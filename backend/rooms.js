// Stateless HTTP transport for serverless hosts. A short-lived room snapshot
// is committed by revision, so concurrent requests cannot advance a tick twice.
import {
  newMatch,
  step,
  DT,
  mapFor,
  rules,
  modes,
  roster,
  clamp,
} from "../src/world.js";
import { clean } from "../src/profile.js";
const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const codeFor = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(5)),
    (n) => alphabet[n % alphabet.length],
  ).join("");
const index = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0);
const axis = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0);
const fail = (message) => ({ type: "error", message });
function start(room, now) {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;
  const people = room.slots.map((c) => c.info);
  const { state } = newMatch(
    room.mode,
    seed,
    people,
    room.settings.bots ? room.settings.capacity : people.length,
    room.settings,
  );
  room.game = { state, seed, at: now };
  delete room.last;
  for (const c of room.slots) {
    c.input = {};
    c.seen = now;
  }
}
function advance(r, now) {
  const g = r.game;
  if (!g || g.state.over) return;
  const game = {
    state: g.state,
    map: mapFor(g.state.stage ?? r.mode, g.seed, r.settings),
  };
  // Carry sub-tick time in integer milliseconds multiplied by the tick rate.
  // Equal timestamps must never advance twice due to floating-point rounding.
  const elapsed =
    Math.max(0, now - g.at) * Math.round(1 / DT) + (g.fraction || 0);
  const steps = Math.min(36, Math.floor(elapsed / 1000));
  g.fraction = elapsed % 1000;
  const inputs = r.slots.map((c, i) => {
    game.state.players[i].bot = !!c.left || now - c.seen > 3200;
    return now - c.seen > 550 ? {} : c.input;
  });
  for (let j = 0; j < steps && !g.state.over; j++) {
    step(game, inputs);
    for (let i of inputs) i.jump = i.dash = i.punch = i.grab = i.dive = false;
  }
  g.at = Math.max(g.at, now);
}
function roomInfo(r, i, now) {
  return {
    type: "lobby",
    code: r.code,
    you: i,
    mode: r.mode,
    settings: r.settings,
    quick: r.quick,
    wait: Math.max(0, r.due - now),
    people: r.slots.map((c) => ({ ...c.info, waiting: c.finalIndex != null })),
  };
}
export async function dispatch(db, msg, now = Date.now()) {
  if (
    !["create", "quick", "join", "start", "sync", "leave", "return"].includes(
      msg?.type,
    )
  )
    return fail("Invalid room action.");
  const type = msg.type,
    mode = index(msg.mode, modes.length);
  const creating = type === "create" || type === "quick",
    entering = creating || type === "join";
  const secret = entering ? crypto.randomUUID() : msg.secret;
  if (typeof secret !== "string" || secret.length !== 36)
    return fail("Invalid room session.");
  const info = {
    name: clean(typeof msg.name === "string" ? msg.name : ""),
    skin: index(msg.skin, roster.length),
    trail: index(msg.trail, 5),
    hat: index(msg.hat, 4),
  };
  let code = msg.code;
  if (creating) {
    await db
      .prepare("DELETE FROM party_rooms WHERE touched < ?")
      .bind(now - 900000)
      .run();
    code =
      type === "quick"
        ? (
            await db
              .prepare(
                "SELECT code FROM party_rooms WHERE queue=? AND touched>? ORDER BY touched LIMIT 1",
              )
              .bind(mode, now - 12000)
              .first()
          )?.code
        : null;
    if (!code) {
      code = codeFor();
      const quick = type === "quick";
      const r = {
        code,
        quick,
        mode,
        settings: rules(quick ? {} : msg.settings),
        slots: [{ secret, info, seen: now, input: {} }],
        due: quick ? now + 8000 : 0,
      };
      await db
        .prepare("INSERT INTO party_rooms VALUES(?,?,0,?,?)")
        .bind(code, quick ? mode : -1, now, JSON.stringify(r))
        .run();
      return { ...roomInfo(r, 0, now), secret };
    }
  }
  if (typeof code !== "string" || !/^[A-Z2-9]{5}$/.test(code))
    return fail("Check the room code.");
  for (let attempts = 0; attempts < 7; attempts++) {
    const row = await db
      .prepare("SELECT body,revision,touched FROM party_rooms WHERE code=?")
      .bind(code)
      .first();
    if (!row || row.touched < now - 900000)
      return fail("Room expired or not found.");
    const r = JSON.parse(row.body);
    if (r.game && !r.game.state.director)
      return fail("The game was updated. Please create a fresh room.");
    if (!r.game) r.slots = r.slots.filter((c) => now - c.seen < 35000);
    if (entering) {
      if (r.quick && type === "join")
        return fail("Use matchmaking for a public room.");
      if (r.game) return fail("Match in progress.");
      if (r.slots.length >= r.settings.capacity) return fail("Room full.");
      r.slots.push({ secret, info, seen: now, input: {} });
    }
    let i = r.slots.findIndex((c) => c.secret === secret && !c.left);
    if (i < 0) return fail("Room session expired.");
    const c = r.slots[i];
    c.seen = Math.max(now, c.seen);
    if (type === "return") delete c.finalIndex;
    // A player can retry a lost final response even if the host has already returned.
    if (type !== "leave" && c.finalIndex != null && r.last) {
      return {
        type: "end",
        you: c.finalIndex,
        mode: r.mode,
        state: r.last.state,
        seed: r.last.seed,
        code,
        quick: r.quick,
        settings: r.settings,
      };
    }
    let response;
    if (type === "leave") {
      if (r.game) c.left = true;
      else r.slots.splice(i, 1);
      response = { type: "left" };
    } else if (type === "start") {
      if (i !== 0 || r.quick || (r.game && !r.game.state.over))
        return fail("Only the host can start a waiting room.");
      if (
        r.slots.some((s) => s.finalIndex != null) ||
        (!r.settings.bots && r.slots.length < 2)
      )
        return { type: "notice", message: "Waiting for the other players." };
      start(r, now);
    }
    if (
      !r.game &&
      r.quick &&
      r.slots.length &&
      (now >= r.due || r.slots.length >= 8)
    )
      start(r, now);
    if (r.game) {
      advance(r, Math.max(row.touched, now));
      if (!response && !c.left) {
        const a = msg.input || {};
        c.input = {
          x: axis(a.x),
          z: axis(a.z),
          jump: c.input.jump || a.jump === true,
          dash: c.input.dash || a.dash === true,
          punch: c.input.punch || a.punch === true,
          grab: c.input.grab || a.grab === true,
          dive: c.input.dive || a.dive === true,
        };
        response = {
          type: r.game.state.over ? "end" : "frame",
          you: i,
          mode: r.mode,
          state: r.game.state,
          seed: r.game.seed,
          code,
          quick: r.quick,
          settings: r.settings,
        };
      }
      if (r.game.state.over && !r.quick) {
        r.last = r.game;
        r.game = null;
        r.slots.forEach((slot, index) => {
          slot.finalIndex = index;
        });
        r.slots = r.slots.filter((q) => !q.left && now - q.seen < 35000);
      }
    } else if (!response) response = roomInfo(r, i, now);
    const change = r.slots.some((q) => !q.left)
      ? db
          .prepare(
            "UPDATE party_rooms SET body=?,touched=?,revision=revision+1,queue=? WHERE code=? AND revision=?",
          )
          .bind(
            JSON.stringify(r),
            Math.max(row.touched, now),
            r.quick && !r.game ? r.mode : -1,
            code,
            row.revision,
          )
      : db
          .prepare("DELETE FROM party_rooms WHERE code=? AND revision=?")
          .bind(code, row.revision);
    if ((await change.run()).meta.changes)
      return { ...response, ...(entering ? { secret } : {}) };
  }
  return { type: "busy" };
}
