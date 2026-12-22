import { json } from "../_lib.js";

export async function onRequestGet({ env }) {
  const row = await env.DB.prepare("SELECT data FROM portfolio WHERE id = 1").first();
  if (!row) return json({});
  try {
    return json(JSON.parse(row.data));
  } catch {
    return json({});
  }
}