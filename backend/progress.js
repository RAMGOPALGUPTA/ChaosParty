import { profileData } from "../src/profile.js";

// This route is reachable only through the hosted worker. Do not treat
// caller-supplied headers on the standalone server as an authenticated user.
export async function progress(request, env, body, json) {
  if (env.local || !env.managedIdentity) return json({ supported: false }, 404);
  const id = request.headers.get("oai-authenticated-user-id");
  if (!id || !request.headers.get("oai-authenticated-user-email"))
    return body
      ? json({ error: "Sign in again." }, 401)
      : json({ guest: true });
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(id),
  );
  const owner = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const read = async () => {
    const row = await env.DB.prepare(
      "SELECT progress, revision FROM party_profiles WHERE owner = ?",
    )
      .bind(owner)
      .first();
    return {
      owner,
      revision: row?.revision ?? 0,
      profile: row ? profileData(JSON.parse(row.progress)) : null,
    };
  };
  if (!body) return json(await read());
  if (
    request.headers.get("origin") !== new URL(request.url).origin ||
    body.owner !== owner
  )
    return json({ error: "Reopen the game to switch players." }, 403);
  const { revision, profile } = body;
  if (
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    !profile ||
    Array.isArray(profile) ||
    typeof profile !== "object" ||
    !Number.isInteger(profile.games)
  )
    return json({ error: "Invalid save." }, 400);
  const encoded = JSON.stringify(profileData(profile));
  const query =
    revision === 0
      ? env.DB.prepare(
          "INSERT INTO party_profiles (progress,updated,owner,revision) VALUES (?,?,?,1) ON CONFLICT(owner) DO NOTHING",
        ).bind(encoded, Date.now(), owner)
      : env.DB.prepare(
          "UPDATE party_profiles SET progress=?,updated=?,revision=revision+1 WHERE owner=? AND revision=?",
        ).bind(encoded, Date.now(), owner, revision);
  if (!(await query.run()).meta.changes) return json(await read(), 409);
  return json({ revision: revision + 1 });
}
