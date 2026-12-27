// Record ten compact position samples a second from the fixed-step simulation.
// This local ghost is purely visual. It never occupies a network or collision slot.
const key = "chaos-rally-ghost-v1";
export function personalBest(seed) {
  try {
    const run = JSON.parse(localStorage.getItem(key));
    if (
      run?.seed === seed &&
      Number.isFinite(run.time) &&
      run.time > 0 &&
      run.time <= 210 &&
      Array.isArray(run.path) &&
      run.path.length >= 3 &&
      run.path.length <= 6310 &&
      run.path.length % 3 === 0 &&
      run.path.every(Number.isFinite)
    )
      return run;
  } catch {}
  return null;
}
export function dailyGhost(seed) {
  const best = personalBest(seed),
    path = [];
  return {
    tick(s) {
      if (s.t < 0) return;
      const p = s.players[0],
        k = s.t * 10;
      if (path.length / 3 <= k)
        path.push(
          Math.round(p.x * 100),
          Math.round(p.y * 100),
          Math.round(p.z * 100),
        );
      if (!best) return;
      const a = Math.min(Math.floor(k) * 3, best.path.length - 3),
        b = Math.min(a + 3, best.path.length - 3);
      const sample = (i) =>
        (best.path[a + i] +
          (best.path[b + i] - best.path[a + i]) * (k - Math.floor(k))) *
        0.01;
      s.ghost = { x: sample(0), y: sample(1), z: sample(2), time: best.time };
    },
    finish(time) {
      if (!time || (best && best.time <= time)) return false;
      try {
        localStorage.setItem(key, JSON.stringify({ seed, time, path }));
        return true;
      } catch {
        return false;
      }
    },
  };
}
