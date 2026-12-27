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
  mode: 11,
  sfx: true,
  music: 0.5,
  blur: true,
  victories: [],
  throws: 0,
  kos: 0,
  tags: 0,
  tours: 0,
  titles: 0,
  tourBest: 0,
  achieved: [],
  dailyDone: false,
  dailyBest: 0,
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
    user.dailyDone = false;
    user.dailyBest = 0;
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
  const loot = map.id >= 11 ? Math.min(18, Math.floor(p.score / 7)) : p.score;
  const xp = done ? 35 + (8 - place) * 7 + loot * 2 : 10;
  const coins = done ? 10 + (8 - place) * 2 + loot + (win ? 20 : 0) : loot;
  user.xp += xp;
  user.coins += coins;
  user.games++;
  if (map.id === 3 || (map.race && map.id !== 11)) user.stars += p.score;
  if (done && ++user.completed % 3 === 0) user.extra++;
  if (win) user.wins++;
  if (done) user.quests[0]++;
  if (map.id === 3 || (map.race && map.id !== 11)) user.quests[1] += p.score;
  if (done && place <= 3) user.quests[2]++;
  const value = map.race
    ? p.finish
    : [3, 6, 12].includes(map.id)
      ? p.score
      : [5, 8, 9, 10].includes(map.id)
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

// A repeatable daily route. Scores stay local, and its completion bonus pays once per UTC day.
export function dailySeed() {
  return Number(day().replaceAll("-", ""));
}
export const milestones = [
  ["Deckhand", "Land 5 throws", "throws", 5, 50],
  ["Ring leader", "Score 15 knockouts", "kos", 15, 80],
  ["Hot potato", "Pass 25 bombs", "tags", 25, 100],
  ["Road warrior", "Finish 3 tournaments", "tours", 3, 120],
  ["Champion", "Win a tournament", "titles", 1, 150],
  ["All-rounder", "Win on 6 different maps", "victories", 6, 180],
];
export function progress(key) {
  return key === "victories" ? user.victories.length : user[key];
}
export function recordGame(map, s, id, place, daily = false) {
  today();
  const tour = s.tour,
    p = s.players[id];
  const rounds = tour
    ? tour.history
        .map((h) => ({
          map: { id: h.stage, race: [0, 1, 7, 11].includes(h.stage) },
          t: h.time,
          p: h.results[id],
          place: h.results[id].place,
        }))
        .filter((r) => !r.p.cut)
    : [{ map, t: s.t, p, place }];
  const rewards = {
    coins: 0,
    xp: 0,
    done: true,
    win: place === 1,
    badges: [],
    best: false,
  };
  for (const r of rounds) {
    const prev = user.best[r.map.id];
    const earned = results(r.map, { t: r.t }, r.p, r.place);
    if (earned.win && !user.victories.includes(r.map.id))
      user.victories.push(r.map.id);
    if (prev != null && user.best[r.map.id] !== prev) rewards.best = true;
    if (!tour) Object.assign(rewards, { done: earned.done, win: earned.win });
    rewards.xp += earned.xp;
    rewards.coins += earned.coins;
    for (const k of ["throws", "kos", "tags"]) user[k] += r.p[k] || 0;
  }
  let bonus = 0;
  if (tour) {
    user.tours++;
    if (place === 1) {
      user.titles++;
      bonus += 50;
    }
    if (tour.route.length === 5)
      user.tourBest = Math.max(user.tourBest, tour.points[id]);
    if (daily) {
      user.dailyBest = Math.max(user.dailyBest, tour.points[id]);
      if (!user.dailyDone) {
        user.dailyDone = true;
        bonus += 90;
        rewards.badges.push("Daily finish +90");
      }
    }
  }
  milestones.forEach(([title, , key, goal, coins], i) => {
    if (!user.achieved.includes(i) && progress(key) >= goal) {
      user.achieved.push(i);
      bonus += coins;
      rewards.badges.push(title + " +" + coins);
    }
  });
  user.coins += bonus;
  rewards.coins += bonus;
  save();
  return rewards;
}

export function nextMilestone() {
  const open = milestones.filter((_, i) => !user.achieved.includes(i));
  const ratio = ([, , key, total]) => progress(key) / total;
  const next = open.sort((a, b) => ratio(b) - ratio(a))[0];
  if (!next) return null;
  const [title, description, key, total, coins] = next;
  return { title, description, coins, total, now: progress(key) };
}
