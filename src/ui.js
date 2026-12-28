import { cloud } from "./cloud.js";
import { save, tiers } from "./profile.js";
import { portal, asset } from "./platform.js";
import { targetText } from "./invite.js";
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
  Bomb,
  Truck,
  Mountain,
  ShoppingBag,
  Snowflake,
} from "lucide";
import { personalBest } from "./ghost.js";
import { dailySeed } from "./profile.js";
import { modes, roster, trails, ratings, levels } from "./world.js";
import { user as u, quests, today, progress, milestones } from "./profile.js";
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
  Bomb,
  Truck,
  Mountain,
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
const sprite = (i) =>
  `style="--col:${((i % 4) * 100) / 3}%;--row:${(Math.floor(i / 4) * 100) / 3}%"`;
const loot = (i) => `<i aria-hidden="true" class="loot" ${sprite(i)}></i>`;
const mini = (i) => `<i aria-hidden="true" class="portrait" ${sprite(i)}></i>`;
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
export const tracks = [
  ["Battle Royale", "Last standing", 12, 4],
  ["Party Rounds", "Knockout", 5, "cut"],
  ["Race Day", "Candy Carnival", 14, 13],
  ["Rally Rush", "Long race", 15, 11],
  ["Custom", "With friends", 10, "party"],
];
let queue;
export function selectTrack(index) {
  if (!tracks[index]) return;
  queue = index;
  const target = tracks[index][3];
  if (typeof target === "number") {
    u.mode = target;
    save();
  }
  renderHome();
}
export function clearTrack() {
  queue = undefined;
}
export function playChoice() {
  const track = tracks[queue];
  return track && typeof track[3] === "string" ? track[3] : "play";
}
const levelText = () => 1 + Math.floor(u.xp / 250);
const statusText = () =>
  ({
    local: u.name,
    guest: "Sign in",
    loading: "Connecting",
    unavailable: "Offline",
    offline: "Retry save",
    saving: "Saving…",
    conflict: "Check save",
    saved: u.name,
  })[cloud.state];
export function syncStatus() {
  const tag = $("#syncStatus");
  if (tag) tag.textContent = statusText();
  if (dialog.open && $("#cloudState")) accountPanel();
}
const accountLink = (text, path) =>
  `<a class="accountLink" target="_top" href="/${path}-with-chatgpt?return_to=%2F">${text}</a>`;
export function accountPanel() {
  if (cloud.state === "local") return profile();
  const rounds = u.games === 1 ? "1 round" : u.games + " rounds";
  let body = "";
  if (cloud.signed) {
    body = `<div class="identity">${mini(u.skin)}<div>${u.name}<small>Level ${levelText()} · ${rounds}</small></div></div>`;
    if (cloud.state === "conflict") {
      body +=
        "<p>Another tab or device has a newer save. Choose the copy to keep. This replaces the other copy.</p>" +
        btn("reloadsave", "Load the cloud save", "solid blue") +
        btn("keepsave", "Keep this device’s progress", "small");
    } else if (cloud.state === "offline")
      body +=
        "<p>Your last change hasn’t synced yet. Keep this tab open until it saves.</p>" +
        btn("retrysave", "Try again", "solid blue") +
        accountLink("Sign in again", "signin");
    else
      body += `<p>${cloud.state === "saved" ? "Progress saved to your account." : "Saving changes…"} Your level, rewards, records and outfits follow you across devices. Sound, graphics and ghost replays stay on this device.</p>`;
    body += btn("profile", "Edit nickname", "small");
    if (cloud.state === "saved") body += accountLink("Sign out", "signout");
  } else if (cloud.state === "unavailable") {
    body =
      "<p>Couldn’t check your account. Your guest save is on this device.</p>" +
      btn("reconnectprofile", "Reload game", "solid gold") +
      btn("profile", "Edit nickname", "small");
  } else {
    body =
      `<div class="identity">${mini(u.skin)}<div>${u.name}<small>Guest · Level ${levelText()} · ${rounds}</small></div></div><p>Sign in with ChatGPT to keep your progress across devices. Choose <b>Google</b> or <b>email</b> on the next screen. New players can create an account there.</p>` +
      accountLink("Sign in or sign up", "signin") +
      "<small>A new save starts with this guest’s progress. Returning players load their existing save. Your guest profile stays on this device.</small>" +
      btn("profile", "Edit guest nickname", "small") +
      btn("close", "Keep playing as guest", "small");
  }
  panel("Player account", '<div id="cloudState"></div>' + body);
}
export function passPanel() {
  panel(
    "Season 1 · Chaos Pass",
    `<p>Play any event to earn XP. Claim each free reward once. Your current total is ${u.xp.toLocaleString()} XP.</p>` +
      tiers
        .map(({ xp, coins, spins }, i) => {
          const have = u.pass.includes(i),
            available = u.xp >= xp;
          return `<div class="tier">${loot(spins ? 9 : 6)}<div>${coins ? coins + " coins" : spins + " free spins"}<small>${xp} XP</small></div>${have ? icon("CheckCheck") : available ? btn("prize-" + i, "Claim", "small gold") : icon("LockKeyhole")}</div>`;
        })
        .join(""),
  );
}
export function renderHome() {
  today();
  const current = queue ?? tracks.findIndex((t) => t[3] === u.mode);
  const tier = tiers.findIndex((v, i) => !u.pass.includes(i));
  const next = tiers[tier];
  const target = next?.xp ?? tiers.at(-1).xp;
  const progress = Math.min(100, (100 * u.xp) / target);
  const wallet = (n, id, i, label) =>
    btn(
      id,
      loot(i) + "<b>" + n.toLocaleString() + "</b>" + icon("Plus"),
      "purse",
      label,
    );
  const sign =
    cloud.state === "guest"
      ? "Sign in or sign up with Google or email via ChatGPT"
      : "Player account";
  home.innerHTML = `
 <div class="cp-header">
   <img class="brand" alt="Chaos Party" src="${asset("brand.webp")}" draggable="false">
   <div class="cp-nav">
   ${btn("home", icon("House", "currentColor") + "Home", "navtab now")}
   ${btn("modes", loot(10) + "Play", "navtab", "All maps and difficulty")}
   ${btn("season", loot(5) + "Pass", "navtab")}
   ${btn("locker", loot(11) + "Locker", "navtab")}
   ${btn("shop", icon("ShoppingBag", "currentColor") + "Shop", "navtab")}
   </div>
   <div class="cp-wallet">${wallet(u.coins, "shop", 6, "Coins · Shop")}${wallet(u.spins + u.extra, "wheel", 9, "Free spins")}</div>
   ${btn("account", mini(u.skin) + `<span><b id="syncStatus">${statusText()}</b><small>Level ${levelText()}</small><i class="lvl"><i style="width:${(u.xp % 250) / 2.5}%"></i></i></span>`, "profileBtn", sign)}
 </div>
 <div class="cp-side">
 ${[
   ["tourmenu", 0, "Events"],
   ["dailyTour", 1, "Daily"],
   ["quests", 2, "Missions"],
   ["party", 3, portal ? "Local" : "Friends"],
   ["records", 4, "Records"],
 ]
   .map(([action, n, label]) => btn(action, loot(n) + label, "railbtn"))
   .join("")}
 </div>
 <div class="cp-right">
 ${btn(
   "season",
   `<span class="seasonTitle">${loot(5)}<span>Season 1<b>Chaos Pass</b></span>${loot(12)}</span>
 <span class="passbar"><i style="width:${progress}%"></i><span>${next ? Math.min(u.xp, target) + " / " + target + " XP" : "Complete!"}</span></span>
 <span class="passitems">${[8, 6, 9].map((i) => `<span>${loot(i)}</span>`).join("")}${next && u.xp >= target ? "<em>Claim!</em>" : ""}</span>`,
   "seasonBtn",
 )}
 ${btn("mode-13", "<span>New map!</span><b>Candy Carnival</b>", "newMap", "Play Candy Carnival")}
 </div>
 <div class="cp-dock"><div class="cp-events">
 ${tracks.map(([title, subtitle, ic], i) => btn(current < 0 && i === 2 ? "play" : "track-" + i, loot(ic) + `<span>${current < 0 && i === 2 ? "Quick Play" : title}</span><small>${current < 0 && i === 2 ? modes[u.mode].name : subtitle}</small>`, "cp-track" + (i === current || (i === 2 && current < 0) ? " active" : ""))).join("")}
 </div>
 ${btn("play", "PLAY" + icon("Play", "currentColor"), "startBtn", current < 0 ? "Play " + modes[u.mode].name : "Play " + tracks[current][0])}
 </div>
 <div class="utility">${btn("settings", icon("Settings"), "utilBtn", "Settings")}${btn("sound", icon(u.sound ? "Volume2" : "VolumeX"), "utilBtn", u.sound ? "Mute" : "Unmute")}${btn("help", icon("Info"), "utilBtn", "How to play")}${!portal && document.fullscreenEnabled ? btn("full", icon(document.fullscreenElement ? "Minimize" : "Maximize"), "utilBtn", "Fullscreen") : ""}</div>`;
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
      [13, 11, 12, 9, 8, 10, 5, 0, 1, 2, 3, 4, 6, 7]
        .map((i) => {
          const m = modes[i];
          return choice(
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
              "Bomb",
              "Truck",
              "Mountain",
              "Flag",
              "Zap",
              "Star",
            ][i],
            m.color,
            u.mode === i,
          );
        })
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
    portal ? "Local party" : "Party",
    btn("partymode", icon("Shuffle") + "Map · " + modes[u.mode].name, "small") +
      choice(
        "split",
        "Split screen",
        "Two players on one keyboard.",
        "Monitor",
        "#7a44ec",
      ) +
      choice(
        "splittour",
        "Two-player Grand Tour",
        "Five rounds on this keyboard.",
        "Trophy",
        "#fa9617",
      ) +
      (portal
        ? ""
        : server
          ? choice(
              "create",
              "Create room",
              "Single map or tournament for 2–8 players.",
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
      (portal
        ? ""
        : btn("server", icon("Globe2") + "Server settings", "small")),
  );
}
export function settings() {
  panel(
    "Settings",
    choice(
      "audio",
      "Master sound",
      u.sound ? "On" : "Off",
      u.sound ? "Volume2" : "VolumeX",
      "#9454ed",
      u.sound,
    ) +
      choice(
        "music",
        "Music volume",
        u.music ? Math.round(u.music * 100) + "% · Tap to change" : "Off",
        "Volume2",
        "#fd7236",
        u.music > 0,
      ) +
      choice(
        "sfx",
        "Sound effects",
        u.sfx ? "On" : "Off",
        "Zap",
        "#3d6bf8",
        u.sfx,
      ) +
      choice(
        "blur",
        "Boost motion blur",
        u.blur ? "On · Single view in high resolution" : "Off",
        "Orbit",
        "#914ad4",
        u.blur,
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
      (portal
        ? ""
        : choice(
            "server",
            "Multiplayer server",
            "Connect to a running Chaos Party host.",
            "Globe2",
            "#00c198",
          )) +
      choice(
        "privacy",
        "Your game data",
        "Progress, nicknames and multiplayer rooms.",
        "Info",
        "#5a46c7",
      ) +
      '<p class="credit">Chaos Party v0.6 · © 2026 Ram Gopal Gupta<br>All rights reserved · <a href="' +
      asset("third-party.txt") +
      '" target="_blank" rel="noopener">Third-party licenses</a></p>',
  );
}
export function locker() {
  panel(
    "Locker",
    '<h2>Characters</h2><div class="closet">' +
      [6, 7, 8, 9, 10, 11, 12, 0, 1, 2, 3, 4, 5]
        .map((i) =>
          btn("skin-" + i, mini(i) + roster[i], u.skin === i ? "chosen" : ""),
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
            : [5, 8, 9, 10].includes(i)
              ? u.best[i] + " KOs"
              : i === 6 || i === 12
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
      "<small>Stars</small></b></div><h2>Career</h2>" +
      '<div class="line">Knockouts · Throws · Tags <span>' +
      u.kos +
      " · " +
      u.throws +
      " · " +
      u.tags +
      '</span></div><div class="line">Titles · Tour best <span>' +
      u.titles +
      " · " +
      u.tourBest +
      " pts</span></div><h2>Personal bests</h2>" +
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
      (cloud.signed
        ? "<p>Check your account in the lobby for your latest save status.</p>"
        : "<p>Personal stats and cosmetics are saved in this browser.</p>"),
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
      .join("") +
      "<p>Quests refresh at midnight UTC.</p>" +
      btn(
        "dailyTour",
        "Daily Tour · " +
          (u.dailyDone ? u.dailyBest + " pts" : "90 bonus coins"),
        "small gold",
      ) +
      "<h2>Career milestones</h2>" +
      milestones
        .map(
          ([title, desc, key, count, prize], i) =>
            '<div class="quest"><div>' +
            title +
            "<small>" +
            desc +
            " · " +
            Math.min(count, progress(key)) +
            "/" +
            count +
            "</small></div><b>" +
            (u.achieved.includes(i) ? "Earned" : coin + prize) +
            "</b></div>",
        )
        .join(""),
  );
}
export function help(two = false) {
  panel(
    two ? "Split screen" : "How to play",
    "<h2>" +
      modes[u.mode].name +
      "</h2><p>" +
      modes[u.mode].hint +
      '</p><div class="line">Move <span>W A S D</span></div><div class="line">Jump <span>Space</span></div><div class="line">Dash / bump <span>Left Shift or E</span></div><div class="line">Dive in midair <span>Q or jump twice</span></div><div class="line">Punch <span>F</span></div><div class="line">Grab / throw <span>G</span></div><p>In combat arenas, grab nearby rivals, aim with movement and tap Grab again to throw. Jump twice while held to escape. Dash just after a hit to recover in the air. Each hit builds heat, making the next launch stronger. Stay clear for four seconds to start cooling down.</p><h2>Rally controls</h2><p>You move forward automatically. A and D steer. W accelerates, S brakes and Shift boosts. Press F to zap a racer ahead. Jump or boost to dodge a zap.</p><div class="line">Pause / menu <span>Esc</span></div>' +
      (two
        ? "<h2>Player 2</h2><p>Use arrows to move, Enter to jump, Right Shift to dash, period to punch and comma to grab. Tap jump again in midair to dive. Two controllers also work.</p>" +
          btn("splitgo", "Start round", "solid gold")
        : "<p>Look for the yellow marker above your pilot. Jump over pink bars, dash to knock rivals away and collect gold stars. A race star blocks the next hit. Chaos effects change the rules mid-round.</p><p>On touchscreens, drag the joystick and tap Jump, Dash, Punch or Grab. On a controller use the left stick, A, B, X and Y. Tap Jump again in midair to dive.</p>" +
          btn("close", "Got it", "solid gold")),
  );
}
export function profile() {
  panel(
    "Player profile",
    (cloud.state === "local"
      ? ""
      : btn(
          "account",
          cloud.signed ? "Cloud save" : "Sign in or sign up",
          "small blue",
        )) +
      (portal
        ? ""
        : "<p>Choose a nickname. Other players can see it when you play online.</p>") +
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
    '<div class="rallybar" hidden></div><div class="tourline"></div><div class="signal"></div><div id="feed"></div><div class="interval" hidden></div><div class="effect"></div><div class="intro"></div><div class="cool"></div><div class="guide"></div>' +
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
      (s.series === 5 ? "Grand Tour · " : s.series === 3 ? "Knockout · " : "") +
      modes[mode].name +
      "</h2>" +
      (quick
        ? '<p id="search">Starting shortly…</p>'
        : '<div class="roomshare">' +
          btn("copy", code + " " + icon("Copy"), "code", "Copy room code") +
          (data.canInvite === false
            ? ""
            : btn(
                "invite",
                icon("UsersRound") + "Invite link",
                "small violet",
              )) +
          "</div>") +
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
      ([5, 8, 10].includes(mode) || s.series
        ? " · " + s.lives + " lives"
        : "") +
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
      "series",
      "Format",
      [
        [0, "Single round"],
        [5, "Grand Tour · 5 rounds"],
        [3, "Knockout · 3 rounds"],
      ],
      0,
    ) +
      field(
        "mode",
        "Opening map",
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
      field("lives", "Arena lives", range(1, 5), 3) +
      "</div>" +
      '<p id="description"></p>' +
      btn("hostgame", "Create room", "solid gold"),
    "party",
  );
  const update = () => {
    const i = Number($("#opt-mode").value);
    $("#description").textContent = modes[i].hint;
    $("#opt-lives").parentNode.hidden =
      ![5, 8, 10].includes(i) && !Number($("#opt-series").value);
  };
  $("#opt-mode").onchange = $("#opt-series").onchange = update;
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

export function tournaments() {
  today();
  panel(
    "Tournaments",
    '<div class="stats"><b>' +
      u.tours +
      "<small>Played</small></b><b>" +
      u.titles +
      "<small>Titles</small></b><b>" +
      u.tourBest +
      "<small>Best tour</small></b></div>" +
      choice(
        "tour",
        "Grand Tour",
        "Five events. Keep your points across rounds. Double points in the final.",
        "Trophy",
        "#ff9712",
      ) +
      choice(
        "cut",
        "Knockout",
        "Eight start, six qualify, four reach the final. Win the last arena for the title.",
        "Flame",
        "#fa3762",
      ) +
      choice(
        "dailyTour",
        "Daily Tour",
        u.dailyDone
          ? "Today’s best · " + u.dailyBest + " points. Try to beat it!"
          : "Same five challenges all day. Finish to earn 90 bonus coins.",
        "CalendarCheck",
        "#00ba96",
      ) +
      btn("party", "Play with friends", "small") +
      "<small>Difficulty · " +
      levels[u.difficulty] +
      " · Change under Play</small>",
  );
}

export function rallyPanel() {
  const best = personalBest(dailySeed());
  panel(
    "Rally",
    "<p>Routes change each run outside Daily Canyon. Steer left and right, press forward for more speed and brake with back. Draft behind a rival to slingshot past.</p>" +
      choice(
        "mode-11",
        "Canyon Rally",
        "2,160 m · Race to the finish. Jump red bars and take the green side of a fork for a shield.",
        "Flag",
        "#ff7b23",
      ) +
      choice(
        "mode-12",
        "Midnight Rush",
        "150 seconds · Chain rings for up to 5× points. Choose gold at twin gates. Double points in the last 25 seconds. Bank at every arch before you crash.",
        "Zap",
        "#803be3",
      ) +
      choice(
        "ghost",
        "Daily Canyon",
        best
          ? "Chase your ghost · " + best.time.toFixed(2) + "s"
          : "Set a time, then race your own ghost on the same course until midnight UTC.",
        "Clock",
        "#16b49e",
      ) +
      "<small>Space jumps. Shift boosts. F zaps a rival ahead. Jump or dash to dodge a lock. Every two rings grant another zap. Three in a row earn a shield.</small>" +
      btn("party", portal ? "Split screen" : "Race with friends", "small"),
  );
}

export function invitePanel(invite) {
  if (invite.code) {
    panel(
      "Party invite",
      '<div class="invitecard">' +
        icon("UsersRound") +
        "<strong>" +
        invite.code +
        "</strong><small>Private room</small></div><p>Join as " +
        u.name +
        " on this game server. Your nickname and character will be visible to other players.</p>" +
        btn("accept", "Join room", "solid gold") +
        btn("close", "Play solo instead", "small"),
    );
  } else {
    panel(
      "Beat my run",
      '<div class="invitecard">' +
        icon("Flag") +
        "<strong>" +
        targetText(invite) +
        "</strong><small>" +
        modes[invite.mode].name +
        " · " +
        levels[invite.difficulty] +
        "</small></div><p>" +
        (invite.mode === 11
          ? "Finish the same 2,160 m road faster. Draft behind rivals and jump red bars to reset your boost."
          : "Beat the score on the same neon course. Bank your chain at each arch. The last 25 seconds count double.") +
        "</p>" +
        btn("challenge", "Take the challenge", "solid gold") +
        btn("close", "Back to lobby", "small"),
    );
  }
}
export function privacyPanel() {
  panel(
    "Your game data",
    "<h2>Saved on this device</h2><p>This browser stores guest progress, device settings and your Daily Canyon ghost. Clearing site data removes these and any pending changes that have not yet synced.</p>" +
      (portal
        ? ""
        : "<h2>Account saves</h2><p>When you sign in through ChatGPT, this site stores your profile against a site-specific account identifier. Sound, graphics and ghost runs stay local. Guest saves and account saves are separate. The game never asks for your password.</p><h2>Playing online</h2><p>Use a nickname and keep personal details out of it. The server receives your nickname, character, actions and match results. Players in the same room can see your name and gameplay. A dedicated server can show recent winners.</p><p>Hosted rooms expire after 15 minutes of inactivity. The server clears expired rooms when new rooms open. Anyone with your room code or invite can join a waiting room with open slots.</p><p>Rally links share the course, difficulty and target result. Share only with people you choose. The shop may set a browser cookie for your wallet.</p>") +
      btn("settings", "Back to settings", "small"),
    "settings",
  );
}
