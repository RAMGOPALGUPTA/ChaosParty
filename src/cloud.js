import { user, profileData, linkProfile, today, save } from "./profile.js";
import { portal } from "./platform.js";
export const cloud = { state: portal ? "local" : "loading" };
const url = "/api/profile";
let owner,
  rev,
  latest,
  writing = false,
  remote,
  notify = () => {},
  timer;
const key = () => "chaos-pending-" + owner;
function set(state) {
  cloud.state = state;
  notify();
}
function store() {
  try {
    if (latest)
      localStorage.setItem(key(), JSON.stringify({ rev, data: latest }));
    else localStorage.removeItem(key());
  } catch {}
}
function change(profile) {
  latest = profile;
  store();
  if (remote) {
    set("conflict");
    return;
  }
  set("saving");
  clearTimeout(timer);
  timer = setTimeout(flush, 200);
}
export async function flush() {
  if (!latest || writing || remote) return;
  const data = latest;
  writing = true;
  set("saving");
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ owner, revision: rev, profile: data }),
      keepalive: true,
      signal: AbortSignal.timeout(9000),
    });
    const result = await response.json();
    if (response.status === 409 && result.owner === owner) {
      if (JSON.stringify(data) !== JSON.stringify(result.profile)) {
        remote = result;
        set("conflict");
        return;
      }
    } else if (!response.ok || result.revision !== rev + 1)
      throw Error("session");
    rev = result.revision;
    if (latest === data) latest = null;
    store();
    set(latest ? "saving" : "saved");
  } catch {
    set("offline");
  } finally {
    writing = false;
    if (latest && cloud.state === "saving") queueMicrotask(flush);
  }
}
export function resolveSave(useCloud) {
  if (!remote) return;
  rev = remote.revision;
  if (useCloud) {
    Object.assign(user, profileData(remote.profile));
    latest = null;
    store();
  }
  remote = null;
  set("saved");
  today();
  if (!useCloud) save();
}
export async function loadProfile(render) {
  if (portal) return;
  try {
    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (response.status === 404) {
      cloud.state = "local";
      return;
    }
    if (!response.ok) throw Error();
    const data = await response.json();
    if (data.guest) {
      cloud.state = "guest";
      return;
    }
    if (!/^[0-9a-f]{64}$/.test(data.owner) || !Number.isInteger(data.revision))
      throw Error();
    owner = data.owner;
    rev = data.revision;
    let pending;
    try {
      pending = JSON.parse(localStorage.getItem(key()));
    } catch {}
    if (pending?.data) {
      if (
        pending.rev !== rev &&
        data.profile &&
        JSON.stringify(profileData(pending.data)) !==
          JSON.stringify(data.profile)
      )
        remote = data;
      Object.assign(user, profileData(pending.data));
    } else if (data.profile) Object.assign(user, profileData(data.profile));
    cloud.signed = true;
    cloud.state = "saved";
    linkProfile(change);
    today();
    if (!data.profile || pending?.data) save();
    window.addEventListener("online", flush);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) flush();
    });
    notify = render;
  } catch {
    cloud.state = "unavailable";
  }
}
