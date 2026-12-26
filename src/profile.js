const key = "chaosparty-v1";
const day = () => new Date().toISOString().slice(0, 10);
export const user = {
  name: "Player",
  skin: 0,
  trail: 0,
  owned: [0],
  hat: 0,
  unlocked: [0],
  spins: 1,
  extra: 0,
  completed: 0,
  difficulty: 1,
  xp: 0,
  coins: 0,
  wins: 0,
  games: 0,
  stars: 0,
  mode: 0,
  sound: true,
  hd: true,
  history: [],
  best: {},
  day: "",
  quests: [0, 0, 0],
  claimed: [false, false, false],
};
export function clean(name) {
  return (
    String(name || "")
      .replace(/[^\p{L}\p{M}\p{N} _-]/gu, "")
      .trim()
      .slice(0, 14) || "Player"
  );
}
try {
  Object.assign(user, JSON.parse(localStorage.getItem(key) || "{}"));
  user.name = clean(user.name);
} catch {}
export function save() {
  try {
    localStorage.setItem(key, JSON.stringify(user));
  } catch {}
}
export function today() {
  if (user.day !== day()) {
    user.day = day();
    user.quests = [0, 0, 0];
    user.spins = 1;
    user.claimed = [false, false, false];
    save();
  }
}
export const quests = [
  ["Finish two rounds", 2, 30],
  ["Collect five stars", 5, 45],
  ["Place in the top three", 1, 50],
];
export function results(map, state, p, place) {
  today();
  const done = !map.race || !!p.finish;
  const win = done && place === 1;
  const xp = done ? 35 + (8 - place) * 7 + p.score * 2 : 10;
  const coins = done
    ? 10 + (8 - place) * 2 + p.score + (win ? 20 : 0)
    : p.score;
  user.xp += xp;
  user.coins += coins;
  user.games++;
  if (map.id === 3 || map.race) user.stars += p.score;
  if (done && ++user.completed % 3 === 0) user.extra++;
  if (win) user.wins++;
  if (done) user.quests[0]++;
  if (map.id === 3 || map.race) user.quests[1] += p.score;
  if (done && place <= 3) user.quests[2]++;
  const value = map.race
    ? p.finish
    : [3, 6].includes(map.id)
      ? p.score
      : map.id === 5
        ? p.kos
        : p.out || state.t;
  if (
    done &&
    (user.best[map.id] == null ||
      (map.race ? value < user.best[map.id] : value > user.best[map.id]))
  )
    user.best[map.id] = value;
  user.history = [{ map: map.id, place, done }, ...user.history].slice(0, 10);
  save();
  return { xp, coins, win, done };
}
