import { effect } from "./input.js";
import { tempo } from "./soundtrack.js";
import { gateX } from "./rally.js";
const write = (node, t) => {
  if (node.textContent !== t) node.textContent = t;
};
export function rallyHud(map, s, ids, old, split, order) {
  const p = s.players[ids[0]],
    root = document.querySelector(".rallybar");
  if (!map.rally || p.out || p.finish || s.t < 0) {
    root.hidden = true;
    return;
  }
  root.hidden = false;
  if (!root.children.length) {
    root.innerHTML =
      '<div class="pace"></div><div class="track"><b></b></div><div class="streak"></div>';
    for (const q of s.players) {
      const pip = document.createElement("i");
      pip.className = q.id === p.id ? "own" : "";
      root.children[1].append(pip);
    }
  }
  const surge = !!(p.boost || p.burst);
  root.classList.toggle("surge", surge);
  const fast = map.night ? s.limit - s.t < 25 : p.z > map.goal * 0.85;
  if (fast !== old.fast) {
    tempo(fast);
    old.fast = fast;
  }
  write(
    root.firstChild,
    Math.round(p.vz * 3.6) +
      " km/h　" +
      (map.night
        ? p.score + " banked  +" + p.stash
        : Math.ceil(Math.max(0, map.goal - p.z)) + " m left"),
  );
  for (let i = 0; i < s.players.length; i++) {
    const q = s.players[i],
      pip = root.children[1].children[i + 1];
    const x = map.night
      ? Math.min(0.99, q.score / Math.max(10, order[0].score))
      : q.z / map.goal;
    pip.style.left = Math.max(0, x * 100) + "%";
  }
  const lock =
    s.t >= 3 &&
    s.players.some(
      (q) =>
        q !== p &&
        !q.finish &&
        !q.safe &&
        !q.warning &&
        q.z > p.z &&
        q.z - p.z < 23 &&
        Math.abs(q.x - p.x) < 7,
    );
  const info =
    map.night && fast
      ? "Double points!"
      : p.warning
        ? "ZAP! Jump or dash"
        : p.shield
          ? "Shield"
          : p.draft > 0.55
            ? "Slipstream"
            : surge
              ? "Boost"
              : p.rings + " rings";
  write(
    root.lastChild,
    info +
      "　×" +
      Math.min(5, Math.max(1, p.chain)) +
      "　" +
      (lock && p.charge && !p.punch ? "Zap ready" : "Zap " + p.charge),
  );
  const gate = map.floors[p.cp + 1],
    signal = document.querySelector(".signal");
  let label = "";
  if (gate) {
    const dist = gate.z - p.z;
    const dx = gateX(map, gate, s.t) - p.x;
    const arrow = Math.abs(dx) < 1.65 ? " ✓" : dx > 0 ? " →" : " ←";
    const timing = dist < Math.max(3, p.vz * 0.58);
    label =
      {
        bar: timing ? "JUMP NOW" : "Barrier",
        fork: gate.lane === 1 ? "Shield ←  /  Jump →" : "← Jump  /  Shield →",
        swing: "Dodge the roller",
        bank: map.night ? "Bank points" : "Checkpoint",
        finish: "Finish",
        double: "Gold ×2" + arrow,
        ring: "Boost" + arrow,
      }[gate.kind] || "";
    label += "　" + Math.ceil(dist) + " m";
    if (
      (gate.kind === "bar" || gate.kind === "swing") &&
      timing &&
      old.cue !== p.cp
    ) {
      effect(540, 995, 0.11);
      old.cue = p.cp;
    }
  }
  const tour = document.querySelector(".tourline");
  if (s.ghost) {
    const delta = Math.round(p.z - s.ghost.z);
    write(
      tour,
      "Ghost " +
        s.ghost.time.toFixed(2) +
        "s · " +
        (delta >= 0 ? "+" : "") +
        delta +
        " m",
    );
  }
  const danger = p.warning > 0;
  signal.classList.toggle("danger", danger);
  write(signal, danger ? "ZAP! Jump or dash now" : p.stun ? "Hit!" : label);
  const fire = document.querySelector("#punch");
  if (fire) {
    fire.disabled = !lock || !p.charge || !!p.punch;
    fire.textContent = "Zap " + p.charge;
  }
  if (old.rings !== undefined && old.rings !== p.rings) {
    effect(620 + Math.min(5, p.chain) * 95, 1510, 0.16, 0.1, "sine");
  }
  if (old.lap !== undefined && old.lap !== p.lap) {
    effect(440, 990, 0.31, 0.14, "triangle");
    effect(660, 1320, 0.23, 0.09, "sine");
  }
  if (danger && !old.warn) effect(950, 130, 0.52, 0.088, "square");
  old.rings = p.rings;
  old.lap = p.lap;
  old.warn = danger;
}
