import "./style.css";
import { market } from "./market.js";
import { lobby, course, draw, resolution } from "./view.js";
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
import { user as u, clean, save, results, quests, today } from "./profile.js";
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

let lastMenuFrame = -1000,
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
const controlsHint = "WASD  Move　 Space  Jump　 Shift  Dash";
const close = () => {
  dialog.close();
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
  close();
  match = null;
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
  prediction = null;
  lastInput = {};
  ids = people;
  split = ids.length === 2;
  current = match.map.id;
  home.hidden = true;
  document.body.className =
    "playing " +
    ["sky", "magma", "tiles", "spark", "cycle", "pier", "neon", "ice"][current];
  course(match.map);
  renderHud(split);
  setupTouch(!split && touchDevice(), [5, 6].includes(current));
  close();
  old = {};
  lag = 0;
  prev = performance.now();
}
function start(id, two = false) {
  online = false;
  const humans = [local()];
  if (two)
    humans.push({
      name: "Player 2",
      skin: (u.skin + 1) % roster.length,
      trail: 1,
    });
  launch(
    newMatch(id, seed(), humans, 8, { difficulty: u.difficulty }),
    two ? [0, 1] : [0],
  );
}
function pause() {
  if (!running() || dialog.open) return;
  paused = !online;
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
          ? "P1 · WASD, Space, Left Shift, F. P2 · Arrows, Enter, Right Shift, period."
          : controlsHint) +
      "</p>" +
      btn("resume", "Resume", "solid gold") +
      (!online && !cup ? btn("restart", "Restart round", "small") : "") +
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
  if (room.people) roomPanel(room);
  else panel("Party room", "<p>Returning to your room…</p>", "leave");
}
function join(type, code, opts = {}) {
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
      if (!match) roomPanel(room);
      break;
    case "notice":
      toast(msg.message);
      break;
    case "start":
      if (!room) room = msg;
      if (running()) {
        match.state = msg.state;
        prediction = null;
        toast("Reconnected");
        return;
      }
      launch(
        {
          map: mapFor(msg.mode, msg.seed, msg.state.settings),
          state: msg.state,
        },
        [msg.you],
      );
      break;
    case "snapshot":
      if (running()) {
        match.state = msg.state;
        prediction = { state: structuredClone(msg.state), map: match.map };
        predictTime = 0;
        lag = 0;
      }
      break;
    case "end":
      if (running()) {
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
  const { map, state: s } = match;
  const order = ranking(map, s);
  const self = s.players[ids[0]],
    place = order.indexOf(self) + 1;
  const reward = results(map, s, self, place);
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
  const score = (p) =>
    cup?.round === 3
      ? cup.points[p.id] + " pts"
      : map.race
        ? p.finish
          ? p.finish.toFixed(2) + "s"
          : "DNF"
        : map.id === 5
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
      " coins</div><div>" +
      rows +
      "</div>" +
      btn(next, label, "solid gold") +
      btn("leave", "Lobby", "small"),
    "leave",
  );
}
function cupStart() {
  cup = {
    round: 0,
    points: Array(8).fill(0),
    sequence: [
      [0, 1, 7][seed() % 3],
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
  const time = Math.ceil(s.limit - Math.max(0, t));
  textOf(
    "#time",
    Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0"),
  );
  const status = (q) =>
    q.out
      ? "Out"
      : q.finish
        ? "Finished"
        : current === 5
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
    map.race
      ? Math.min(100, Math.floor((p.best / map.goal) * 100)) + "%"
      : current === 6
        ? "Zone moves in " + Math.ceil(5 - (Math.max(0, t) % 5)) + "s"
        : m.name,
  );
  const dash = (q) =>
    ([5, 6].includes(current)
      ? (q.punch ? "Punch " + q.punch.toFixed(1) + "s" : "Punch ready") + " · "
      : "") +
    (q.shield ? "Shield · " : "") +
    (q.cool ? "Dash " + q.cool.toFixed(1) + "s" : "Dash ready");
  textOf(".cool", split ? "" : dash(p));
  textOf(
    ".guide",
    split
      ? dash(p)
      : p.out || p.finish
        ? "Spectating remaining players"
        : !touchDevice() && t < 8
          ? controlsHint + ([5, 6].includes(current) ? "　 F  Punch" : "")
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
  const until = 7 + 13 * Math.ceil((t - 7) / 13) - t;
  textOf(
    ".effect",
    s.chaos >= 0
      ? "⚡ " + events[s.chaos] + " · " + Math.ceil(6 - ((t - 7) % 13)) + "s"
      : s.settings?.chaos && until <= 2 && t > 0
        ? "Chaos in " + Math.ceil(until)
        : "",
  );
  if (old.score != null && p.score > old.score) effect(880, 1440, 0.16);
  if (p.stun && !old.stun) effect(200, 46, 0.19, 0.18, "triangle");
  else if (p.burst && !old.burst) effect(600, 98, 0.2);
  else if (p.vy > 6 && old.ground) effect(280, 715, 0.17);
  if (old.falls != null && p.falls > old.falls && !p.out) {
    toast(
      current === 5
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
    kos: p.kos,
    count,
    chaos: s.chaos,
    score: p.score,
    stun: p.stun,
    burst: p.burst,
    ground: p.ground,
    falls: p.falls,
    place,
  };
}
function frame(now) {
  const dt = Math.max(0.001, Math.min((now - prev) * 0.001, 0.16));
  prev = now;
  if (!match) {
    if (!dialog.open && now - lastMenuFrame > 32) {
      draw(now * 0.001, dt);
      lastMenuFrame = now;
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
        const next = dialog.open ? { x: 0, z: 0 } : sample(false)[0];
        send({ type: "input", ...next });
        lastInput = next;
      }
      // Predict only a few ticks of motion. Results always use server frames.
      if (prediction) {
        lag += dt;
        const input = [];
        input[ids[0]] = lastInput;
        while (lag >= DT && predictTime < 0.18 && !prediction.state.over) {
          step(prediction, input);
          lag -= DT;
          predictTime += DT;
          lastInput = input[ids[0]] = { x: lastInput.x, z: lastInput.z };
        }
      }
    } else {
      lag += dt;
      while (lag >= DT && !match.state.over) {
        step(match, sample(split));
        lag -= DT;
      }
    }
    draw(now * 0.001, dt, prediction?.state || match.state, ids);
    if (match.state.over) endRound();
    else updateHud();
  }
  requestAnimationFrame(frame);
}
function pick(i) {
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
  effect();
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
      start(current, split);
      break;
    case "modes":
      modesPanel();
      break;
    case "mode":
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
    case "sound":
    case "audio":
      u.sound = !u.sound;
      sound(u.sound);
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
document.addEventListener("click", (e) => {
  const a = e.target.closest("button")?.dataset.action;
  if (a) action(a);
});
dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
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
resolution(u.hd);
sound(u.sound);
toHome();
refresh();
requestAnimationFrame(frame);
