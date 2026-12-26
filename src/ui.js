import {
  createElement,
  Volume2,
  VolumeX,
  Settings,
  Maximize,
  Minimize,
  Trophy,
  Shirt,
  UsersRound,
  Gamepad2,
  BookOpen,
  Star,
  Pencil,
  X,
  Check,
  Flag,
  Flame,
  Grid2X2,
  Orbit,
  Play,
  Pause,
  Zap,
  Copy,
  ChevronLeft,
  ChevronRight,
  Globe2,
  Monitor,
  Medal,
  Boxes,
  LockKeyhole,
  UserRound,
  CalendarCheck,
  Clock,
  Shuffle,
  House,
  RotateCcw,
  Info,
  Plus,
  Crown,
  CheckCheck,
  ShoppingBag,
  Snowflake,
} from "lucide";
import { modes, roster, trails, ratings, levels } from "./world.js";
import { user as u, quests, today } from "./profile.js";
import { skins } from "./art.js";
const icons = {
  Volume2,
  VolumeX,
  Settings,
  Maximize,
  Minimize,
  Trophy,
  Shirt,
  UsersRound,
  Gamepad2,
  BookOpen,
  Star,
  Pencil,
  X,
  Check,
  Flag,
  Flame,
  Grid2X2,
  Orbit,
  Play,
  Pause,
  Zap,
  Copy,
  ChevronLeft,
  ChevronRight,
  Globe2,
  Monitor,
  Medal,
  Boxes,
  LockKeyhole,
  UserRound,
  CalendarCheck,
  Clock,
  Shuffle,
  House,
  RotateCcw,
  Info,
  Plus,
  Crown,
  CheckCheck,
  ShoppingBag,
  Snowflake,
};
export const $ = (s) => document.querySelector(s),
  home = $("#home"),
  hud = $("#hud"),
  dialog = $("#dialog");
export const icon = (name, fill = "none") =>
  createElement(icons[name], {
    "aria-hidden": "true",
    "stroke-width": 2.7,
    fill,
  }).outerHTML;
export const btn = (id, body, css = "", label = "") =>
  '<button class="' +
  css +
  '" data-action="' +
  id +
  '" ' +
  (label ? 'aria-label="' + label + '" title="' + label + '"' : "") +
  ">" +
  body +
  "</button>";
const coin = '<span class="coin">' + icon("Star", "currentColor") + "</span>";
const mini = (i) =>
  '<span class="mini" style="--a:' +
  skins[i][0] +
  ";--b:" +
  skins[i][1] +
  '"><i></i></span>';
const choice = (id, title, desc, ic, color, checked = false) =>
  btn(
    id,
    '<b style="--bg:' +
      color +
      '">' +
      icon(ic) +
      "</b><span>" +
      title +
      "<small>" +
      desc +
      "</small></span>" +
      (checked ? icon("Check") : ""),
    "choice" + (checked ? " selected" : ""),
  );
export const panel = (title, html, exit = "close") => {
  if ($("#toast")) document.body.append($("#toast"));
  dialog.innerHTML =
    "<header><h1>" +
    title +
    "</h1>" +
    (exit ? btn(exit, icon("X"), "exit", "Close") : "") +
    "</header><section>" +
    html +
    "</section>";
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
};
const topIcon = (id, ic, label) => btn(id, icon(ic), "tile", label);
const tab = (id, ic, color, label) =>
  btn(
    id,
    '<span class="tile ' +
      color +
      '">' +
      icon(ic, ic === "Trophy" ? "#ffdb12" : "currentColor") +
      "</span>" +
      label,
    "tab",
  );
export function renderHome() {
  today();
  const name = u.name,
    level = 1 + Math.floor(u.xp / 250);
  home.innerHTML =
    '<div class="bar">' +
    btn(
      "profile",
      mini(u.skin) +
        '<div class="nick"><div>' +
        name +
        " " +
        icon("Pencil") +
        "</div><span>LV " +
        level +
        '<i><b style="width:' +
        (u.xp % 250) / 2.5 +
        '%"></b></i></span></div>',
      "profile",
      "Edit profile",
    ) +
    '<div class="corner">' +
    btn(
      "shop",
      coin + u.coins + "<b>" + icon("Plus") + "</b>",
      "wallet",
      "Coins and shop",
    ) +
    topIcon(
      "sound",
      u.sound ? "Volume2" : "VolumeX",
      u.sound ? "Mute sound" : "Enable sound",
    ) +
    topIcon("settings", "Settings", "Settings") +
    "</div></div>" +
    '<div class="actions"><img src="/logo.webp" alt="Chaos Party" draggable="false">' +
    btn("play", icon("Play", "currentColor") + "Play", "big gold") +
    '<div class="duo">' +
    btn("party", icon("UsersRound", "currentColor") + "Party", "big violet") +
    btn("modes", icon("Grid2X2") + "Modes", "big blue") +
    "</div></div>" +
    '<div class="carousel">' +
    btn("prev", icon("ChevronLeft"), "cycle", "Previous character") +
    btn("next", icon("ChevronRight"), "cycle", "Next character") +
    "</div>" +
    '<div class="pilot">' +
    roster[u.skin] +
    "</div>" +
    "<nav>" +
    tab("shop", "ShoppingBag", "skybag", "Shop") +
    tab("locker", "Shirt", "rose", "Locker") +
    tab("records", "Trophy", "amber", "Records") +
    tab("quests", "CalendarCheck", "mint", "Quests") +
    "</nav>" +
    '<div class="help">' +
    btn(
      "help",
      icon("Gamepad2") + "<span>How to play</span>",
      "manual",
      "How to play",
    ) +
    (document.fullscreenEnabled
      ? topIcon(
          "full",
          document.fullscreenElement ? "Minimize" : "Maximize",
          "Toggle fullscreen",
        )
      : "") +
    "</div>";
}
export function modesPanel() {
  panel(
    "Choose a mode",
    '<div class="levels">' +
      levels
        .map((l, i) =>
          btn("difficulty-" + i, l, i === u.difficulty ? "on" : ""),
        )
        .join("") +
      "</div><small>Choose difficulty, then tap a map to play. Map ratings show the base challenge.</small>" +
      modes
        .map((m, i) =>
          choice(
            "mode-" + i,
            m.name,
            m.type + " · " + ratings[i] + " · " + m.hint,
            [
              "Flag",
              "Flame",
              "Grid2X2",
              "Star",
              "Orbit",
              "Zap",
              "Crown",
              "Snowflake",
            ][i],
            m.color,
            u.mode === i,
          ),
        )
        .join("") +
      choice(
        "cup",
        "Chaos Cup",
        "Three rounds · Highest total wins.",
        "Trophy",
        "#8559fb",
      ) +
      choice(
        "random",
        "Surprise me",
        "Play a random map.",
        "Shuffle",
        "#ef569d",
      ),
  );
}
export function partyPanel(server) {
  panel(
    "Party",
    btn("partymode", icon("Shuffle") + "Map · " + modes[u.mode].name, "small") +
      choice(
        "split",
        "Split screen",
        "Two players on one keyboard.",
        "Monitor",
        "#7a44ec",
      ) +
      (server
        ? choice(
            "create",
            "Create room",
            "Host up to eight players.",
            "UsersRound",
            "#02bceb",
          ) +
          choice(
            "join",
            "Join room",
            "Enter a five-character room code.",
            "Gamepad2",
            "#fa629b",
          ) +
          choice(
            "quick",
            "Online match",
            "Find players for " + modes[u.mode].name + ".",
            "Globe2",
            "#00c198",
          )
        : '<p class="note">Server unavailable. Reopen Party to try again or connect a different server. Split screen works offline.</p>') +
      btn("server", icon("Globe2") + "Server settings", "small"),
  );
}
export function settings() {
  panel(
    "Settings",
    choice(
      "audio",
      "Sound effects",
      u.sound ? "On" : "Off",
      u.sound ? "Volume2" : "VolumeX",
      "#9454ed",
      u.sound,
    ) +
      choice(
        "graphics",
        "High resolution",
        u.hd ? "On · Best detail" : "Off · Lower graphics load",
        "Monitor",
        "#01b9de",
        u.hd,
      ) +
      choice("profile", "Player profile", u.name, "UserRound", "#ff8d44") +
      choice(
        "server",
        "Multiplayer server",
        "Connect to a running Chaos Party host.",
        "Globe2",
        "#00c198",
      ),
  );
}
export function locker() {
  panel(
    "Locker",
    '<h2>Characters</h2><div class="closet">' +
      roster
        .map((name, i) =>
          btn("skin-" + i, mini(i) + name, u.skin === i ? "chosen" : ""),
        )
        .join("") +
      '</div><h2>Trails <span class="balance">' +
      coin +
      u.coins +
      "</span></h2><p>Earn coins by playing rounds and completing quests.</p>" +
      trails
        .map((name, i) =>
          btn(
            "trail-" + i,
            '<i class="swatch t' +
              i +
              '"></i>' +
              name +
              "<span>" +
              (u.trail === i
                ? "Equipped"
                : u.owned.includes(i)
                  ? "Equip"
                  : coin + " " + i * 50) +
              "</span>",
            "line",
          ),
        )
        .join(""),
  );
}
export function records(board) {
  const best = modes
    .map(
      (m, i) =>
        '<div class="line">' +
        m.name +
        "<span>" +
        (u.best[i] == null
          ? "—"
          : i === 3
            ? u.best[i] + " stars"
            : i === 5
              ? u.best[i] + " KOs"
              : i === 6
                ? u.best[i] + " pts"
                : u.best[i].toFixed(2) + "s") +
        "</span></div>",
    )
    .join("");
  panel(
    "Records",
    '<div class="stats"><b>' +
      u.games +
      "<small>Rounds</small></b><b>" +
      u.wins +
      "<small>Wins</small></b><b>" +
      u.stars +
      "<small>Stars</small></b></div><h2>Personal bests</h2>" +
      best +
      (u.history.length
        ? "<h2>Recent results</h2>" +
          u.history
            .slice(0, 4)
            .map(
              (h) =>
                '<div class="line">' +
                modes[h.map].name +
                "<span>" +
                (h.done ? "#" + h.place : "DNF") +
                "</span></div>",
            )
            .join("")
        : "") +
      (board?.length
        ? "<h2>Recent online winners</h2>" +
          board
            .map(
              (h) =>
                '<div class="line">' +
                h.name +
                "<span>" +
                modes[h.mode].name +
                "</span></div>",
            )
            .join("")
        : "") +
      "<p>Personal stats and cosmetics are saved in this browser.</p>",
  );
}
export function daily() {
  today();
  panel(
    "Daily quests",
    quests
      .map(
        ([title, count, price], i) =>
          '<div class="quest"><div>' +
          title +
          "<small>" +
          Math.min(count, u.quests[i]) +
          " / " +
          count +
          "</small></div>" +
          (u.claimed[i]
            ? "<b>Claimed</b>"
            : btn(
                "claim-" + i,
                coin + price,
                "small " + (u.quests[i] >= count ? "gold" : "muted"),
              )) +
          "</div>",
      )
      .join("") + "<p>Quests refresh at midnight UTC.</p>",
  );
}
export function help(two = false) {
  panel(
    two ? "Split screen" : "How to play",
    "<h2>" +
      modes[u.mode].name +
      "</h2><p>" +
      modes[u.mode].hint +
      '</p><div class="line">Move <span>W A S D</span></div><div class="line">Jump <span>Space</span></div><div class="line">Dash / bump <span>Left Shift or E</span></div><div class="line">Punch · Pier & Circuit <span>F</span></div><div class="line">Pause / menu <span>Esc</span></div>' +
      (two
        ? "<h2>Player 2</h2><p>Use arrow keys to move, Enter to jump Right Shift to dash and period to punch. Two controllers also work.</p>" +
          btn("splitgo", "Start round", "solid gold")
        : "<p>Look for the yellow marker above your pilot. Jump over pink bars, dash to knock rivals away and collect gold stars. A race star blocks the next hit. Chaos effects change the rules mid-round.</p><p>On touchscreens, drag the joystick and tap Jump, Dash or Punch. With a controller use the left stick, A, B and X.</p>" +
          btn("close", "Got it", "solid gold")),
  );
}
export function profile() {
  panel(
    "Player profile",
    '<label for="name">Display name</label><input id="name" maxlength="14" value="' +
      u.name +
      '" autocomplete="off"><p>Level ' +
      (1 + Math.floor(u.xp / 250)) +
      " · " +
      (u.xp % 250) +
      " / 250 XP</p>" +
      btn("rename", "Save", "solid gold"),
  );
}
export function renderHud(split) {
  hud.hidden = false;
  hud.innerHTML =
    '<div class="readout"><b id="place"></b><span id="stat"></span></div><div class="timer">' +
    icon("Clock") +
    '<span id="time"></span></div>' +
    btn(
      "pause",
      icon("Pause", "currentColor"),
      "tile pause",
      "Pause or leave",
    ) +
    '<div class="effect"></div><div class="intro"></div><div class="cool"></div><div class="guide"></div>' +
    (split ? '<div id="splitline"></div><div class="second"></div>' : "");
}
let toastTimer;
export function toast(msg) {
  const el = $("#toast");
  (dialog.open ? dialog : document.body).append(el);
  el.innerText = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2300);
}
export function roomPanel(data) {
  const { people, you, code, quick, mode, settings: s } = data;
  const awaiting = people.some((p) => p.waiting);
  const ready = !awaiting && (s.bots || people.length > 1);
  panel(
    quick ? "Finding players" : "Party room",
    "<h2>" +
      modes[mode].name +
      "</h2>" +
      (quick
        ? '<p id="search">Starting shortly…</p>'
        : btn("copy", code + " " + icon("Copy"), "code", "Copy room code")) +
      people
        .map(
          (p, i) =>
            '<div class="line">' +
            mini(p.skin) +
            p.name +
            (i === you ? " (you)" : "") +
            "<span>" +
            (p.waiting ? "Results" : i === 0 && !quick ? "Host" : "Ready") +
            "</span></div>",
        )
        .join("") +
      "<p>" +
      people.length +
      "/" +
      s.capacity +
      " players · " +
      levels[s.difficulty] +
      " · " +
      (s.time || modes[mode].time) +
      "s · Chaos " +
      (s.chaos ? "on" : "off") +
      (mode === 5 ? " · " + s.lives + " lives" : "") +
      "</p><small>" +
      (awaiting
        ? "Waiting for players to return."
        : s.bots
          ? "Bots fill open spots."
          : ready
            ? "Humans only."
            : "Waiting for a second player.") +
      "</small>" +
      (!quick && !you && ready
        ? btn("launch", "Start match", "solid gold")
        : "") +
      btn("leave", "Leave room", "small"),
    "leave",
  );
}

export function customPanel() {
  const field = (key, label, options, value) =>
    "<label>" +
    label +
    '<select id="opt-' +
    key +
    '">' +
    options
      .map(
        ([n, k]) =>
          '<option value="' +
          n +
          '" ' +
          (value === n ? "selected" : "") +
          ">" +
          k +
          "</option>",
      )
      .join("") +
    "</select></label>";
  const range = (min, max) =>
    Array.from({ length: max - min + 1 }, (_, i) => [i + min, i + min]);
  const toggle = [
    [1, "On"],
    [0, "Off"],
  ];
  panel(
    "Custom room",
    field(
      "mode",
      "Map",
      modes.map((m, i) => [i, m.name + " · " + m.type]),
      u.mode,
    ) +
      '<div class="options">' +
      field(
        "difficulty",
        "Difficulty",
        levels.map((v, i) => [i, v]),
        u.difficulty,
      ) +
      field("capacity", "Room size", range(2, 8), 8) +
      field("bots", "Fill with bots", toggle, 1) +
      field("chaos", "Chaos events", toggle, 1) +
      field(
        "time",
        "Round length",
        [
          [0, "Map default"],
          ...[30, 60, 90, 120].map((t) => [t, t + " seconds"]),
        ],
        0,
      ) +
      field("lives", "Pier lives", range(1, 5), 3) +
      "</div>" +
      '<p id="description"></p>' +
      btn("hostgame", "Create room", "solid gold"),
    "party",
  );
  const update = () => {
    const i = Number($("#opt-mode").value);
    $("#description").textContent = modes[i].hint;
    $("#opt-lives").parentNode.hidden = i !== 5;
  };
  $("#opt-mode").onchange = update;
  update();
}
export function roomOptions() {
  const opts = {};
  for (const select of dialog.querySelectorAll("select")) {
    const key = select.id.slice(4),
      value = Number(select.value);
    opts[key] = ["bots", "chaos"].includes(key) ? !!value : value;
  }
  return opts;
}
