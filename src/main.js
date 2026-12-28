import { loadProfile, flush, resolveSave } from "./cloud.js";
import { claimTier } from "./profile.js";
import { choosePilot } from "./view.js";
import {
  selectTrack,
  clearTrack,
  playChoice,
  syncStatus,
  accountPanel,
  passPanel,
} from "./ui.js";
import {
  readInvite,
  inviteURL,
  runTarget,
  targetText,
  verdict,
} from "./invite.js";
import { portal, integrated } from "./platform.js";
import { invitePanel, privacyPanel } from "./ui.js";
import { muteEffects } from "./input.js";
import { muteMusic } from "./soundtrack.js";
import { theme, combat, stocked } from "./arenas.js";
import { feedback } from "./feedback.js";
import "./style.css";
import "./carnival.css";
import { market } from "./market.js";
import { dailyGhost } from "./ghost.js";
import { rallyPanel } from "./ui.js";
import { unlock, track, mix, cheer, tempo } from "./soundtrack.js";
import { rallyHud } from "./rallyHud.js";
import { motion, lobby, course, draw, resolution } from "./view.js";
import {
  newMatch,
  mapFor,
  ranking,
  step,
  DT,
  modes,
  events,
  roster,
} from "./world.js";
import {
  controls,
  setupTouch,
  sample,
  clearInputs,
  effect,
  sound,
} from "./input.js";
import {
  user as u,
  clean,
  save,
  recordGame,
  dailySeed,
  nextMilestone,
  quests,
  today,
} from "./profile.js";
import {
  serverInfo,
  host,
  setHost,
  connect,
  disconnect,
  send,
} from "./network.js";
import {
  $,
  btn,
  icon,
  dialog,
  panel,
  home,
  hud,
  renderHome,
  modesPanel,
  tournaments,
  customPanel,
  roomOptions,
  partyPanel,
  settings,
  locker,
  records,
  daily,
  help,
  profile,
  renderHud,
  toast,
  roomPanel,
} from "./ui.js";

let bridge,
  challenge = null,
  shareRun = null;
const entry = portal ? null : readInvite(location.hash);
function lobbyLink(data) {
  return roomPanel({ ...data, canInvite: !host() });
}
async function share(data) {
  const url = inviteURL(location.href, data);
  const section = dialog.querySelector("section");
  if (!section || !dialog.open) return;
  let field = section.querySelector(".sharefield");
  if (!field) {
    field = document.createElement("input");
    field.className = "sharefield";
    field.readOnly = true;
    field.setAttribute("aria-label", "Copy this link");
    field.onclick = () => field.select();
    const control = section.querySelector(
      data.code ? ".roomshare" : '[data-action="sharerun"]',
    );
    if (control) control.after(field);
    else section.prepend(field);
  }
  field.value = url;
  field.focus();
  field.select();
  try {
    await navigator.clipboard.writeText(url);
    toast(data.code ? "Invite link copied" : "Challenge link copied");
  } catch {
    toast("Select and copy the link");
  }
}
let ghost = null,
  dailyRun = false,
  clip = [],
  highlight = null,
  lastCapture = 0,
  replay = null;
let nextMenuFrame = 0,
  match,
  prediction,
  lastInput = {},
  predictTime = 0,
  ids,
  paused = false,
  online = false,
  room = null,
  queueEnd = 0,
  info = null,
  cup = null,
  split = false,
  prev = 0,
  lag = 0,
  lastSend = 0,
  old = {},
  current = 0;
const seed = () => Math.floor(Math.random() * 1e6);
const touchDevice = () =>
  matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0;
const local = () => ({
  name: u.name,
  skin: u.skin,
  hat: u.hat,
  trail: u.trail,
});
const refresh = () => serverInfo().then((v) => (info = v));
const controlsHint = "WASD move · Space jump · Q dive · Shift dash";
const close = () => {
  dialog.close();
  mix(false);
  clearInputs();
  paused = false;
};
const running = () => match && !match.state.over;
const leave = () => {
  disconnect();
  room = null;
  online = false;
  cup = null;
  queueEnd = 0;
  toHome();
};
function toHome() {
  bridge?.gameplay(false);
  challenge = shareRun = null;
  track("lobby");
  mix(false);
  tempo(false);
  close();
  match = null;
  ghost = null;
  dailyRun = false;
  clip = [];
  highlight = null;
  replay = null;
  split = false;
  document.body.className = "";
  home.hidden = false;
  hud.hidden = true;
  setupTouch(false);
  renderHome();
  lobby(u.skin, u.hat);
}
function launch(game, people) {
  match = game;
  predictTime = 0;
  prediction = null;
  lastInput = {};
  ids = people;
  split = ids.length === 2;
  current = match.map.id;
  track(match.map.race || match.map.rally ? "rally" : "arena");
  mix(false);
  tempo(false);
  clip = [];
  lastCapture = -10;
  replay = null;
  home.hidden = true;
  document.body.className = "playing " + theme[current];
  course(match.map);
  renderHud(split);
  setupTouch(!split && touchDevice(), combat(current) || match.map.rally);
  if (match.map.rally) $("#grab")?.remove();
  close();
  old = {};
  lag = 0;
  prev = performance.now();
}
function start(id, two = false, series = 0, isDaily = false, rival = null) {
  challenge = rival;
  dailyRun = isDaily;
  highlight = null;
  const gameSeed = rival?.seed ?? (isDaily ? dailySeed() : seed());
  ghost = isDaily && id === 11 && !series ? dailyGhost(gameSeed) : null;

  online = false;
  const humans = [local()];
  if (two)
    humans.push({
      name: "Player 2",
      skin: (u.skin + 1) % roster.length,
      trail: 1,
    });
  launch(
    newMatch(id, gameSeed, humans, 8, {
      difficulty: rival?.difficulty ?? (isDaily ? 1 : u.difficulty),
      series,
    }),
    two ? [0, 1] : [0],
  );
}
function pause() {
  if (!running() || dialog.open) return;
  paused = !online;
  mix(true);
  clearInputs();
  panel(
    online ? "Match menu" : "Paused",
    "<h2>" +
      modes[current].name +
      "</h2><p>" +
      modes[current].hint +
      "</p><p>" +
      (online
        ? "The online round continues while this menu is open."
        : split
          ? "P1 · WASD, Space, Shift, F, G. P2 · Arrows, Enter, Right Shift, period, comma."
          : match.map.rally
            ? "A/D steer · W accelerate · S brake · Space jump · Shift boost · F zap"
            : controlsHint +
              (combat(current) ? " · F punch · G grab or throw" : "")) +
      "</p>" +
      btn("resume", "Resume", "solid gold") +
      (!online && !cup && !match.state.tour
        ? btn("restart", "Restart round", "small")
        : "") +
      btn("leave", "Leave match", "small"),
    "resume",
  );
}
function showRoom() {
  toHome();
  if (!room) {
    leave();
    return;
  }
  send({ type: "return" });
  if (room.people) lobbyLink(room);
  else panel("Party room", "<p>Returning to your room…</p>", "leave");
}
function join(type, code, opts = {}) {
  dailyRun = false;
  highlight = null;
  online = true;
  panel(
    "Connecting",
    "<p>Waiting for the game server…</p>" + btn("leave", "Cancel", "small"),
    "leave",
  );
  try {
    connect(type, code, receive, running, opts);
  } catch {
    leave();
    toast("Could not reach the server.");
  }
}
function receive(msg) {
  switch (msg.type) {
    case "lobby":
      room = msg;
      queueEnd = performance.now() + msg.wait;
      if (!match) lobbyLink(room);
      break;
    case "notice":
      toast(msg.message);
      break;
    case "start":
      if (!room) room = msg;
      if (!running()) highlight = null;
      if (running()) {
        if (current !== msg.state.stage)
          launch(
            {
              map: mapFor(msg.state.stage, msg.state.seed, msg.state.settings),
              state: msg.state,
            },
            ids,
          );
        match.state = msg.state;
        prediction = null;
        toast("Reconnected");
        return;
      }
      launch(
        {
          map: mapFor(msg.state.stage, msg.seed, msg.state.settings),
          state: msg.state,
        },
        [msg.you],
      );
      break;
    case "snapshot":
      if (running()) {
        if (current !== msg.state.stage) {
          launch(
            {
              map: mapFor(msg.state.stage, msg.state.seed, msg.state.settings),
              state: msg.state,
            },
            ids,
          );
          return;
        }
        match.state = msg.state;
        prediction = { state: structuredClone(msg.state), map: match.map };
        predictTime = 0;
        lag = 0;
      }
      break;
    case "end":
      if (running()) {
        if (current !== msg.state.stage)
          launch(
            {
              map: mapFor(msg.state.stage, msg.state.seed, msg.state.settings),
              state: msg.state,
            },
            ids,
          );
        match.state = msg.state;
        endRound();
      }
      break;
    case "error":
      leave();
      panel(
        "Party unavailable",
        '<p id="problem"></p>' + btn("party", "Back to Party", "solid gold"),
      );
      $("#problem").textContent = msg.message;
      break;
    case "retry":
      toast("Reconnecting…");
      break;
  }
}
const ordinal = (n) => n + (["st", "nd", "rd"][n - 1] || "th");
function endRound() {
  bridge?.finish();
  if (online) capture();
  const { map, state: s } = match;
  const order = ranking(map, s);
  const self = s.players[ids[0]],
    place = order.indexOf(self) + 1;
  const reward = recordGame(map, s, self.id, place, dailyRun);
  if (reward.win || (map.rally && self.finish)) cheer();
  tempo(false);
  mix(true);
  if (ghost?.finish(self.finish))
    reward.badges.push("Daily ghost saved · " + self.finish.toFixed(2) + "s");
  shareRun =
    !portal && !online && !split && !cup && !s.tour
      ? runTarget(map, self)
      : null;
  const goal = nextMilestone();
  const goalCard = goal
    ? '<div class="nextgoal"><b>' +
      goal.title +
      " · +" +
      goal.coins +
      " coins</b><small>" +
      goal.description +
      "　" +
      goal.now +
      " / " +
      goal.total +
      '</small><progress value="' +
      goal.now +
      '" max="' +
      goal.total +
      '"></progress></div>'
    : "";
  effect(reward.win ? 560 : 410, reward.win ? 1300 : 224, 0.41);
  setupTouch(false);
  hud.hidden = true;
  let list = order,
    title = reward.done
      ? reward.win
        ? "Victory!"
        : ordinal(place) + " place"
      : "Time’s up!";
  let next = "again",
    label = "Play again",
    sub = modes[current].name;
  if (cup) {
    order.forEach(
      (p, i) => (cup.points[p.id] += map.race && !p.finish ? 0 : 8 - i),
    );
    cup.round++;
    if (cup.round === 3) {
      list = [...order].sort((a, b) => cup.points[b.id] - cup.points[a.id]);
      title = "Chaos Cup · " + ordinal(list.indexOf(self) + 1);
      sub = "Final standings";
      label = "New cup";
      next = "cup";
    } else {
      sub += " · Round " + cup.round + " of 3";
      next = "round";
      label = "Next round";
    }
  }
  if (s.tour) {
    sub =
      (dailyRun
        ? "Daily Tour"
        : s.tour.route.length === 3
          ? "Knockout"
          : "Grand Tour") + " · Final standings";
    next = dailyRun
      ? "dailyTour"
      : split
        ? "splittour"
        : s.tour.route.length === 5
          ? "tour"
          : "cut";
    label = dailyRun ? "Beat your score" : "New tournament";
  }
  if (ghost) {
    next = "ghost";
    label = "Race the ghost";
    sub =
      "Daily Canyon · " +
      (self.finish ? self.finish.toFixed(2) + "s" : "Time limit");
  }
  if (map.rally && !s.tour)
    sub += " · " + self.rings + " rings · Best chain " + self.maxChain;
  if (split)
    title =
      "P1 " +
      ordinal(place) +
      " · P2 " +
      ordinal(order.indexOf(s.players[1]) + 1);
  if (online) {
    label = room?.quick ? "Find new match" : "Return to room";
    next = room?.quick ? "quick" : "room";
  }
  if (challenge) {
    title = verdict(challenge, self);
    sub =
      "Target " +
      targetText(challenge) +
      " · You " +
      (shareRun ? targetText(shareRun) : map.night ? "0 pts" : "DNF");
    label = "Retry challenge";
    next = "challenge";
  }
  const score = (p) =>
    s.tour
      ? s.tour.route.length === 5
        ? s.tour.points[p.id] + " pts"
        : p.cut
          ? "Out"
          : "Finalist"
      : cup?.round === 3
        ? cup.points[p.id] + " pts"
        : map.night
          ? p.score + " pts"
          : map.race
            ? p.finish
              ? p.finish.toFixed(2) + "s"
              : "DNF"
            : map.id === 9
              ? p.kos + " KO · " + p.hits + " hits"
              : stocked(map.id)
                ? p.kos + " KO · " + p.lives + " ♥"
                : map.id === 6
                  ? p.score + " pts"
                  : map.id === 3
                    ? p.score + " ★"
                    : (p.out || s.t).toFixed(1) + "s";
  const rows = list
    .map(
      (p, i) =>
        '<div class="placing ' +
        (ids.includes(p.id) ? "me" : "") +
        '"><b>' +
        (i + 1) +
        "</b>" +
        p.name +
        (p.bot ? "<small>BOT</small>" : "") +
        "<span>" +
        score(p) +
        (cup && cup.round < 3 ? " · " + cup.points[p.id] + " pts" : "") +
        "</span></div>",
    )
    .join("");
  panel(
    title,
    "<h2>" +
      sub +
      '</h2><div class="reward">+' +
      reward.xp +
      " XP　+" +
      reward.coins +
      " coins</div>" +
      (reward.best ? '<div class="pb">Personal best!</div>' : "") +
      reward.badges
        .map((title) => '<div class="pb">' + title + "</div>")
        .join("") +
      btn(next, label, "solid gold") +
      (shareRun
        ? btn("sharerun", icon("Flag") + "Challenge a friend", "small violet")
        : "") +
      "<div>" +
      rows +
      "</div>" +
      goalCard +
      (highlight
        ? btn("watch", icon("Play") + "Watch highlight", "small")
        : "") +
      btn("leave", "Lobby", "small"),
    "leave",
  );
  if (reward.win) {
    dialog.classList.add("winner");
    dialog.addEventListener("close", () => dialog.classList.remove("winner"), {
      once: true,
    });
  }
}
function cupStart() {
  cup = {
    round: 0,
    points: Array(8).fill(0),
    sequence: [
      [0, 1, 7, 13][seed() % 4],
      [3, 6][seed() % 2],
      [2, 4, 5][seed() % 3],
    ],
  };
  start(cup.sequence[0]);
}
function textOf(selector, value) {
  const el = $(selector);
  if (el && el.textContent !== value) el.textContent = value;
}
function updateHud() {
  const { map, state: s } = match,
    t = s.t,
    p = s.players[ids[0]],
    m = modes[current],
    order = ranking(map, s),
    place = order.indexOf(p) + 1;
  feedback(s, p.id, old, dailyRun);
  if (s.tour?.pause) return;
  const time = Math.max(0, Math.ceil(s.limit - Math.max(0, t)));
  textOf(
    "#time",
    Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0"),
  );
  const status = (q) =>
    q.out
      ? "Out"
      : q.finish
        ? "Finished"
        : map.night
          ? ordinal(order.indexOf(q) + 1) + " · " + q.score + " pts"
          : current === 9
            ? q.kos + " KO · " + q.hits + " hits"
            : stocked(current)
              ? q.lives + " ♥ · " + q.kos + " KO"
              : current === 6
                ? q.score + " pts"
                : current === 3
                  ? q.score + " ★"
                  : map.race
                    ? ordinal(order.indexOf(q) + 1)
                    : s.players.filter((x) => !x.out).length + " left";
  textOf("#place", split ? "P1 · " + status(p) : status(p));
  textOf(
    "#stat",
    map.rally
      ? map.night
        ? "Rush"
        : Math.min(100, Math.floor((p.best / map.goal) * 100)) + "%"
      : map.race
        ? Math.min(100, Math.floor((p.best / map.goal) * 100)) + "%"
        : current === 6
          ? "Zone moves in " + Math.ceil(5 - (Math.max(0, t) % 5)) + "s"
          : m.name,
  );
  const dash = (q) =>
    map.rally
      ? (q.cool ? "Boost " + q.cool.toFixed(1) : "Boost ready") +
        " · " +
        (q.warning ? "Jump now!" : "Zap " + q.charge)
      : (combat(current)
          ? (q.punch ? "Punch " + q.punch.toFixed(1) + "s" : "Punch ready") +
            " · "
          : "") +
        (q.carry >= 0
          ? "Throw · "
          : combat(current)
            ? q.reach
              ? "Grab " + q.reach.toFixed(1) + " · "
              : "Grab ready · "
            : "") +
        (q.heat > 0 ? Math.ceil(q.heat) + "% heat · " : "") +
        (q.power
          ? "Power " + Math.ceil(q.power) + " · "
          : q.jet
            ? "Boost " + Math.ceil(q.jet) + " · "
            : "") +
        (q.shield ? "Shield · " : "") +
        (q.cool ? "Dash " + q.cool.toFixed(1) + "s" : "Dash ready");
  textOf(".cool", split ? "" : dash(p));
  textOf(
    ".guide",
    split
      ? dash(p)
      : p.out || p.finish
        ? ""
        : !touchDevice() && t < 8
          ? map.rally
            ? "A/D steer · W speed · Space jump · F zap"
            : combat(current)
              ? "Space jump · F punch · G grab / throw"
              : controlsHint
          : "",
  );
  if (split)
    textOf(
      ".second",
      "P2 · " + status(s.players[1]) + " · " + dash(s.players[1]),
    );
  const punchButton = $("#punch");
  if (punchButton) {
    punchButton.disabled = !!p.punch;
    punchButton.textContent = p.punch ? p.punch.toFixed(1) : "Punch";
  }
  const dashButton = $("#dash");
  if (dashButton) {
    dashButton.disabled = !!p.cool;
    dashButton.textContent = p.cool ? p.cool.toFixed(1) : "Dash";
  }
  rallyHud(map, s, ids, old, split, order);
  if (challenge)
    textOf(
      ".tourline",
      "Beat " +
        targetText(challenge) +
        (challenge.mode === 11
          ? " · " + Math.max(0, s.t).toFixed(1) + "s"
          : ""),
    );
  const count = t < 0 ? Math.ceil(-t) : t < 0.68 ? "GO!" : "";
  if (old.count !== count) {
    if (count) effect(t < 0 ? 455 : 840, t < 0 ? 410 : 1150, 0.18);
    $(".intro").innerHTML = count
      ? (t < 0 ? m.name + "<small>" + m.hint + "</small>" : "") +
        "<b>" +
        count +
        "</b>"
      : "";
  }
  if (old.chaos !== s.chaos && s.chaos >= 0)
    effect(180, 980, 0.45, 0.095, "triangle");
  const until = s.director.next - t;
  textOf(
    ".effect",
    s.chaos >= 0
      ? "⚡ " +
          events[s.chaos] +
          " · " +
          Math.ceil(s.director.expires - t) +
          "s"
      : s.settings?.chaos && until <= 2 && t > 0
        ? events[s.director.choice] + " in " + Math.ceil(until)
        : "",
  );
  if (!map.rally && old.score != null && p.score > old.score)
    effect(880, 1440, 0.16);
  if (p.stun && !old.stun) effect(200, 46, 0.19, 0.18, "triangle");
  else if (p.burst && !old.burst) effect(600, 98, 0.2);
  else if (p.vy > 6 && old.ground) effect(280, 715, 0.17);
  if (!map.rally && old.falls != null && p.falls > old.falls && !p.out) {
    toast(
      stocked(current)
        ? p.lives === 1
          ? "1 life left"
          : p.lives + " lives left"
        : map.race
          ? "Back to checkpoint"
          : "Back in play",
    );
    effect(170, 62, 0.3);
  }
  if (old.kos != null && p.kos > old.kos) {
    toast("Knockout!  +1 KO");
    effect(480, 1360, 0.32);
  }
  old = {
    serial: old.serial,
    rings: old.rings,
    lap: old.lap,
    cue: old.cue,
    fast: old.fast,
    warn: old.warn,
    tick: old.tick,
    kos: p.kos,
    count,
    chaos: s.chaos,
    score: p.score,
    stun: p.stun,
    burst: p.burst,
    ground: p.ground,
    falls: p.falls,
    place,
    finished: old.finished,
  };
}
function readInputs() {
  const set = sample(split);
  for (let i = 0; i < ids.length; i++) {
    const p = match.state.players[ids[i]],
      a = set[i];
    if (
      a.jump &&
      !p.ground &&
      p.heldBy < 0 &&
      !p.grace &&
      !p.hasDived &&
      p.y > 0.14
    ) {
      a.dive = true;
      a.jump = false;
    }
  }
  return set;
}
function capture() {
  const s = match.state,
    p = s.players[ids[0]];
  const decisive =
    p.kos > (clip.at(-1)?.players[p.id].kos || 0) ||
    (p.finish && !old.finished);
  if (
    s.t < 0 ||
    s.tour?.pause ||
    (s.t - lastCapture < 0.068 && !s.over && !decisive)
  )
    return;
  lastCapture = s.t;
  clip.push(structuredClone(s));
  if (clip.length > 52) clip.shift();
  if (clip.length > 4 && (decisive || (s.over && !highlight))) {
    highlight = { map: match.map, frames: clip.slice(), ids: [...ids] };
  }
  old.finished = !!p.finish;
}
function stopReplay() {
  replay = null;
  hud.hidden = true;
  dialog.showModal();
}
function watch() {
  if (!highlight) return;
  dialog.close();
  hud.hidden = false;
  document.body.className = "playing " + theme[highlight.map.id];
  course(highlight.map);
  hud.innerHTML =
    '<div class="readout"><b>Highlight</b></div>' +
    btn("backresult", "Results", "small pause");
  replay = { index: 0, at: highlight.frames[0].t };
}
function frame(now) {
  const dt = Math.max(0.001, Math.min((now - prev) * 0.001, 0.16));
  prev = now;
  bridge?.gameplay(
    !!(
      running() &&
      !paused &&
      !document.hidden &&
      !dialog.open &&
      match.state.t >= 0 &&
      !match.state.tour?.pause
    ),
  );
  if (replay) {
    const frames = highlight.frames;
    replay.at += dt * 0.78;
    while (
      replay.index + 1 < frames.length &&
      frames[replay.index + 1].t <= replay.at
    )
      replay.index++;
    const frame = frames[replay.index];
    draw(frame.t, dt, frame, highlight.ids);
    if (replay.at > frames.at(-1).t + 0.5) stopReplay();
  } else if (!match) {
    if (!dialog.open && !document.hidden && now >= nextMenuFrame) {
      const began = performance.now();
      draw(now * 0.001, dt);
      // Leave the event loop time for taps on devices with slow software rendering.
      const cost = performance.now() - began;
      nextMenuFrame = Math.max(
        now + 32,
        began + cost + Math.min(86, cost * 0.45),
      );
    }
    if (room?.quick)
      textOf(
        "#search",
        "Starting in " + Math.max(0, Math.ceil((queueEnd - now) / 1000)) + "s",
      );
  } else if (running() && !paused) {
    if (online) {
      if (now - lastSend > 28) {
        lastSend = now;
        const next =
          dialog.open || match.state.tour?.pause
            ? { x: 0, z: 0 }
            : readInputs()[0];
        send({ type: "input", ...next });
        lastInput = next;
      }
      // Predict only a few ticks of motion. Results always use server frames.
      if (prediction) {
        lag += dt;
        const input = [];
        input[ids[0]] = lastInput;
        while (lag >= DT && predictTime < 0.18 && !prediction.state.over) {
          if (prediction.state.tour?.pause) break;
          step(prediction, input);
          lag -= DT;
          predictTime += DT;
          lastInput = input[ids[0]] = { x: lastInput.x, z: lastInput.z };
        }
      }
    } else {
      lag += dt;
      while (lag >= DT && !match.state.over) {
        step(match, readInputs());
        ghost?.tick(match.state);
        if (current !== match.map.id) {
          launch(match, ids);
          break;
        }
        lag -= DT;
      }
    }
    capture();
    draw(now * 0.001, dt, prediction?.state || match.state, ids);
    if (match.state.over) endRound();
    else updateHud();
  }
  requestAnimationFrame(frame);
}
function pick(i) {
  nextMenuFrame = 0;
  u.skin = (i + roster.length) % roster.length;
  save();
  lobby(u.skin, u.hat);
  renderHome();
}
function serverPanel() {
  panel(
    "Multiplayer server",
    '<p>Use the origin of a trusted Chaos Party server. It receives your display name, character and inputs. Leave blank for this site.</p><label for="host">Server address</label><input id="host" placeholder="https://game.example.com" autocomplete="off">' +
      btn("savehost", "Save server", "solid gold"),
  );
  $("#host").value = host();
}
async function action(a) {
  if (bridge?.busy || !a) return;
  if (
    bridge &&
    match?.state.over &&
    [
      "again",
      "cup",
      "cut",
      "tour",
      "dailyTour",
      "splittour",
      "round",
      "ghost",
      "leave",
    ].includes(a)
  ) {
    await bridge.betweenRounds();
  }
  unlock();
  effect();
  if (a === "play") a = playChoice();
  const [id, k] = a.split("-"),
    i = Number(k);
  if (
    [
      "shop",
      "wheel",
      "packs",
      "wear",
      "buy",
      "roll",
      "order",
      "verify",
    ].includes(id)
  )
    return market(a);
  switch (id) {
    case "home":
      clearTrack();
      renderHome();
      lobby(u.skin, u.hat);
      break;
    case "track":
      selectTrack(i);
      if (i === 3) rallyPanel();
      if (i === 4) {
        clearTrack();
        renderHome();
        return action("party");
      }
      break;
    case "account":
      accountPanel();
      break;
    case "retrysave":
      await flush();
      accountPanel();
      break;
    case "reconnectprofile":
      location.reload();
      break;
    case "reloadsave":
    case "keepsave":
      resolveSave(id === "reloadsave");
      clearTrack();
      toHome();
      break;
    case "season":
      passPanel();
      break;
    case "prize":
      if (claimTier(i)) {
        effect(380, 1440, 0.24);
        renderHome();
        passPanel();
        toast("Reward claimed!");
      }
      break;
    case "invite":
      if (room && !host()) await share({ code: room.code });
      break;
    case "sharerun":
      if (shareRun) await share(shareRun);
      break;
    case "challenge":
      if (entry?.mode) start(entry.mode, false, 0, false, entry);
      break;
    case "privacy":
      privacyPanel();
      break;
    case "accept": {
      if (!entry?.code) return;
      if (host()) {
        toast("Clear your custom server in Settings first.");
        break;
      }
      panel("Party", '<p id="accepting">Checking the room server…</p>');
      const ok = await refresh();
      if (!dialog.open || !$("#accepting")) return;
      if (ok) join("join", entry.code);
      else {
        invitePanel(entry);
        toast("Room server unavailable. Try again.");
      }
      break;
    }
    case "ghost":
      start(11, false, 0, true);
      break;
    case "rallies":
      rallyPanel();
      break;
    case "watch":
      watch();
      break;
    case "backresult":
      stopReplay();
      break;
    case "tourmenu":
      tournaments();
      break;
    case "tour":
    case "splittour":
    case "dailyTour":
      start(
        id === "dailyTour"
          ? [8, 9, 10][dailySeed() % 3]
          : [8, 9, 10][seed() % 3],
        id === "splittour",
        5,
        id === "dailyTour",
      );
      break;
    case "cut":
      start([0, 7, 1, 13][seed() % 4], false, 3);
      break;
    case "difficulty":
      u.difficulty = i;
      save();
      modesPanel();
      break;
    case "play":
      start(u.mode);
      break;
    case "again":
    case "restart":
      start(current, split, 0, !!ghost, challenge);
      break;
    case "modes":
      modesPanel();
      break;
    case "mode":
      clearTrack();
      u.mode = i;
      save();
      start(i);
      break;
    case "random":
      start(seed() % modes.length);
      break;
    case "cup":
      cupStart();
      break;
    case "round":
      start(cup.sequence[cup.round]);
      break;
    case "profile":
      profile();
      break;
    case "rename":
      u.name = clean($("#name").value);
      save();
      renderHome();
      close();
      break;
    case "party":
      if (!info) {
        panel("Party", '<p id="connecting">Checking multiplayer server…</p>');
        await refresh();
        if (!dialog.open || !$("#connecting")) return;
      }
      partyPanel(info);
      break;
    case "partymode":
      clearTrack();
      u.mode = (u.mode + 1) % modes.length;
      save();
      partyPanel(info);
      break;
    case "split":
      help(true);
      break;
    case "splitgo":
      start(u.mode, true);
      break;
    case "join":
      panel(
        "Join room",
        '<label for="code">Room code</label><input id="code" maxlength="5" autocomplete="off" placeholder="ABCDE">' +
          btn("enter", "Join room", "solid gold"),
      );
      break;
    case "enter": {
      const code = $("#code").value.toUpperCase().trim();
      if (!/^[A-Z2-9]{5}$/.test(code)) {
        toast("Enter a five-character code.");
        break;
      }
      join("join", code);
      break;
    }
    case "create":
      customPanel();
      break;
    case "hostgame": {
      const opts = roomOptions();
      u.mode = opts.mode;
      save();
      join("create", undefined, opts);
      break;
    }
    case "quick":
      if (match) leave();
      join(id);
      break;
    case "launch":
      send({ type: "start" });
      break;
    case "room":
      showRoom();
      break;
    case "copy":
      try {
        await navigator.clipboard.writeText(room.code);
        toast("Room code copied");
      } catch {
        toast("Room code · " + room.code);
      }
      break;
    case "server":
      serverPanel();
      break;
    case "savehost":
      try {
        setHost($("#host").value.trim());
        await refresh();
        partyPanel(info);
      } catch (e) {
        toast(e.message);
      }
      break;
    case "settings":
      settings();
      break;
    case "music":
      u.music = ((Math.round(u.music * 4) + 1) % 5) / 4;
      if (u.music) u.sound = true;
      sound(u.sound && u.sfx);
      mix();
      save();
      renderHome();
      settings();
      break;
    case "sfx":
      u.sfx = !u.sfx;
      if (u.sfx) u.sound = true;
      sound(u.sound && u.sfx);
      mix();
      save();
      renderHome();
      settings();
      effect();
      break;
    case "blur":
      u.blur = !u.blur;
      motion(u.blur);
      save();
      settings();
      break;
    case "sound":
    case "audio":
      u.sound = !u.sound;
      sound(u.sound && u.sfx);
      mix();
      save();
      renderHome();
      if (id === "audio") settings();
      if (u.sound) effect();
      break;
    case "graphics":
      u.hd = !u.hd;
      resolution(u.hd);
      save();
      settings();
      break;
    case "help":
      help();
      break;
    case "full":
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        toast("Fullscreen unavailable");
      }
      break;
    case "locker":
      locker();
      break;
    case "skin":
      pick(i);
      locker();
      break;
    case "prev":
    case "next":
      pick(u.skin + (id === "prev" ? -1 : 1));
      break;
    case "trail":
      if (!u.owned.includes(i)) {
        if (u.coins < i * 50) {
          toast(
            "Earn " + (i * 50 - u.coins) + " more coins to unlock this trail.",
          );
          break;
        }
        u.coins -= i * 50;
        u.owned.push(i);
      }
      u.trail = i;
      save();
      renderHome();
      locker();
      break;
    case "records":
      records(info?.board);
      refresh().then(() => {
        if (dialog.open && $("h1")?.textContent === "Records")
          records(info?.board);
      });
      break;
    case "quests":
      daily();
      break;
    case "claim":
      today();
      if (!u.claimed[i] && u.quests[i] >= quests[i][1]) {
        u.claimed[i] = true;
        u.coins += quests[i][2];
        save();
        renderHome();
        daily();
        effect(770, 1250, 0.19);
      } else toast("Quest still in progress");
      break;
    case "pause":
      pause();
      break;
    case "leave":
      leave();
      break;
    case "resume":
    case "close":
      close();
      break;
  }
}
document.addEventListener("keydown", (e) => {
  if (replay && e.code === "Escape") {
    e.preventDefault();
    stopReplay();
  }
});
document.addEventListener("click", (e) => {
  const a = e.target.closest("button")?.dataset.action;
  if (a) action(a);
});
dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
  if (bridge?.busy) return;
  if (match?.state.over || (online && !match)) leave();
  else close();
});
dialog.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.matches("input")) {
    e.preventDefault();
    action({ name: "rename", host: "savehost", code: "enter" }[e.target.id]);
  }
});
document.addEventListener("fullscreenchange", renderHome);
controls(() => running() && !dialog.open, pause);
choosePilot((id, main) => {
  if (dialog.open || match) return;
  unlock();
  effect();
  if (main) locker();
  else pick(id);
});
async function boot() {
  await loadProfile(syncStatus);
  resolution(u.hd);
  motion(u.blur);
  sound(u.sound && u.sfx);
  mix();
  toHome();
  if (entry) {
    invitePanel(entry);
    try {
      history.replaceState(null, "", location.pathname + location.search);
    } catch {}
  }
  if (!portal) refresh();
  requestAnimationFrame(frame);
}
if (integrated) {
  import("./portal-full.js")
    .then(({ preparePortal }) =>
      preparePortal((flag) => {
        muteEffects(flag);
        muteMusic(flag);
      }),
    )
    .then((api) => {
      bridge = api;
    })
    .catch(() => {})
    .finally(boot);
} else boot();
