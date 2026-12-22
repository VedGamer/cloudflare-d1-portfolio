import { isAuthorized, json } from "../../_lib.js";

export async function onRequestPut({ request, env }) {
  if (!isAuthorized(request, env)) {
    return json({ error: "Unauthorized" }, 401);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }

  if (!payload || typeof payload !== "object") {
    return json({ error: "Portfolio payload must be an object." }, 400);
  }

  await env.DB.prepare(
    `INSERT INTO portfolio (id, data, updated_at)
     VALUES (1, ?1, CURRENT_TIMESTAMP)
     ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = CURRENT_TIMESTAMP`
  )
    .bind(JSON.stringify(payload))
    .run();

  return json({ ok: true });
}