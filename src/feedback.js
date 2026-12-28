import { $, toast } from "./ui.js";
import { effect, contact } from "./input.js";
import { gateAt, lavaPhase, powerNames } from "./arenas.js";
import { modes } from "./world.js";
const update = (selector, msg) => {
  const el = $(selector);
  if (el && el.textContent !== msg) el.textContent = msg;
};
export function feedback(s, id, old, daily) {
  const p = s.players[id],
    t = s.t,
    tour = s.tour;
  const inter = $(".interval");
  if (tour?.pause) {
    if (inter.hidden) {
      const next = modes[tour.route[tour.round + 1]].name;
      const knockout = tour.route.length === 3,
        gains = tour.history.at(-1).gain;
      inter.hidden = false;
      inter.innerHTML =
        "<section><h1>" +
        (tour.cut.includes(id)
          ? "Spectating"
          : knockout
            ? "Qualified!"
            : "Round " + (tour.round + 1) + " complete") +
        "</h1>" +
        tour.order
          .map(
            (k, i) =>
              '<div class="placing ' +
              (id === k ? "me" : "") +
              '"><b>' +
              (i + 1) +
              "</b>" +
              s.players[k].name +
              "<span>" +
              (tour.cut.includes(k)
                ? "Out"
                : knockout
                  ? "Qualified"
                  : "+" + gains[k] + "　" + tour.points[k] + " pts") +
              "</span></div>",
          )
          .join("") +
        "<h2>Next · " +
        next +
        ' <b id="until"></b></h2></section>';
      effect(420, 990, 0.3);
    }
    update("#until", Math.ceil(tour.pause) + "s");
    return;
  }
  inter.hidden = true;
  if (tour)
    update(
      ".tourline",
      (daily
        ? "Daily Tour"
        : tour.route.length === 5
          ? "Grand Tour"
          : "Knockout") +
        "　" +
        (tour.round + 1) +
        " / " +
        tour.route.length +
        (tour.route.length === 5 ? "　" + tour.points[id] + " pts" : "") +
        (tour.round === 4 ? " · 2×" : ""),
    );
  let signal = "",
    hot = false;
  if (p.out || p.finish) {
    const q =
      s.players.find((q) => !q.bot && !q.finish && !q.out) ||
      s.players.find((q) => !q.finish && !q.out);
    if (q)
      signal =
        "Watching " +
        q.name +
        (s.players.every((r) => r.bot || r.out) ? " · Fast forward" : "");
  } else if (p.heldBy >= 0) {
    signal = "Jump to escape!　" + p.escape + " / 2";
    hot = true;
  } else if (p.stun && !p.cool) signal = "Dash to recover!";
  else if (p.carry >= 0) signal = "Aim + throw　" + p.grip.toFixed(1) + "s";
  else if (s.fuse) {
    const time = Math.max(0.01, s.fuse.end - t);
    hot = s.fuse.owner === id;
    signal =
      (hot ? "TAG SOMEONE!" : s.players[s.fuse.owner].name + " has the bomb") +
      "　" +
      time.toFixed(1) +
      "s";
    if ((hot || time < 2.1) && old.tick !== Math.ceil(time))
      effect(760, 550, 0.083);
    old.tick = Math.ceil(time);
  } else if (s.stage === 10 && t > 0) {
    const v = lavaPhase(s);
    if (v.warning) {
      hot = v.hot;
      signal =
        (hot ? "Stay on mint" : "Find mint") +
        "　" +
        (hot ? v.left : v.left - 2).toFixed(1) +
        "s";
    }
  } else if (s.stage === 9 && t > 0) {
    const gate = gateAt(s);
    hot = gate.lane === p.support && gate.z - p.z < 14 && gate.z - p.z > 0;
    const leader = [...s.players].sort((a, b) => b.kos - a.kos)[0];
    signal = hot
      ? "JUMP THE GATE!"
      : leader.kos
        ? leader.name + " leads · " + leader.kos + " KO"
        : "";
  }
  if (s.stage === 13 && !p.finish) {
    if (p.lastBounce && p.boost)
      signal = p.shield ? "Shield + boost!" : "Boost! Dash ready";
    else if (t > 0.7 && t < 4) signal = "Go for the mint spring pad!";
  }
  if (t < 0) signal = "";
  update(".signal", signal);
  $(".signal").classList.toggle("danger", hot);
  for (const e of s.vfx) {
    if (e.n <= (old.serial || 0) || t - e.t > 0.55) continue;
    const me = e.actor === id || e.target === id;
    if (e.kind === "bounce" || e.kind === "superbounce") {
      if (e.actor === id) {
        const big = e.kind === "superbounce";
        effect(235, big ? 1670 : 1030, 0.31, 0.08, "sine");
        if (big) toast("Super bounce!");
      }
    } else if (e.kind === "bonus") {
      if (e.actor === id) {
        toast(powerNames[e.target]);
        effect(320, 1380, 0.24);
      }
    } else if (e.kind === "ko" || e.kind === "blast") {
      if (e.kind === "ko" || e.target >= 0) {
        const winner = s.players[e.actor],
          victim = s.players[e.target];
        if (victim) {
          const entry = document.createElement("div");
          entry.textContent =
            (winner ? winner.name + " knocked out " : "Fuse blew on ") +
            victim.name;
          $("#feed").prepend(entry);
          setTimeout(() => entry.remove(), 2400);
        }
      }
      contact(e.kind, (e.x - p.x) / 12);
    } else if (
      me &&
      ["ring", "boost", "check", "zap", "dodge", "clear"].includes(e.kind)
    ) {
      // The rally HUD already scores rings and checkpoints with pitched cues.
      if (e.kind === "zap" && e.actor === id)
        effect(1750, 110, 0.24, 0.075, "sawtooth");
      if (e.kind === "dodge" || e.kind === "clear")
        effect(460, 1180, 0.18, 0.075, "sine");
    } else if (me) {
      contact(e.kind, (e.x - p.x) / 12);
      if (e.actor === id && e.kind === "save")
        toast(s.stage >= 11 ? "Shield saved you!" : "Air recovery!");
      if (e.actor === id && e.kind === "throw") toast("Thrown!");
      if (e.kind === "escape" && e.actor === id) toast("Escaped!");
    }
  }
  old.serial = s.serial;
  const grab = $("#grab"),
    jump = $("#jump");
  if (grab) {
    grab.textContent =
      p.carry >= 0 ? "Throw" : p.reach ? p.reach.toFixed(1) : "Grab";
    grab.disabled = p.carry < 0 && !!p.reach;
  }
  if (jump)
    jump.textContent =
      p.heldBy >= 0 ? "Escape" : p.ground || p.hasDived ? "Jump" : "Dive";
}
