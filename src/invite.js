// Share only the public room code, or a reproducible solo challenge.
// Fragments never send the invite, target or room code to the web host.
export function readInvite(hash) {
  const room = /^#room=([A-Z2-9]{5})$/i.exec(hash);
  if (room) return { code: room[1].toUpperCase() };
  const race = /^#race=(11|12)\.(\d{1,8})\.([012])\.(\d{1,5})$/.exec(hash);
  if (!race) return null;
  const [, mode, seed, difficulty, mark] = race.map(Number);
  if (!mark || (mode === 11 && (mark > 21000 || mark < 6000))) return null;
  return { mode, seed, difficulty, mark };
}
export function inviteURL(origin, invite) {
  const url = new URL(origin);
  url.search = "";
  url.hash = invite.code
    ? "room=" + invite.code
    : "race=" +
      [invite.mode, invite.seed, invite.difficulty, invite.mark].join(".");
  if (!readInvite(url.hash)) throw new Error("Invalid invite");
  return url.href;
}
export const targetText = ({ mode, mark }) =>
  mode === 11 ? (mark / 100).toFixed(2) + "s" : mark + " pts";
export function runTarget(map, player) {
  const mark = map.night ? player.score : Math.round(player.finish * 100);
  if (!mark || !map.rally || map.settings.time || map.settings.series)
    return null;
  return {
    mode: map.id,
    seed: map.seed,
    difficulty: map.settings.difficulty,
    mark,
  };
}
export function verdict(race, p) {
  const time = race.mode === 11;
  if (time && !p.finish) return "Time ran out";
  const delta = time
    ? race.mark - Math.round(p.finish * 100)
    : p.score - race.mark;
  if (!delta) return "Dead heat!";
  return (
    (delta > 0 ? "Won by " : "Missed by ") +
    targetText({ ...race, mark: Math.abs(delta) })
  );
}
