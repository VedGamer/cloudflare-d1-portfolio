export async function onRequestGet({ params, env }) {
  const row = await env.DB.prepare(
    "SELECT name, mime, data FROM files WHERE id = ?"
  )
    .bind(params.id)
    .first();

  if (!row) {
    return new Response("Not found", { status: 404 });
  }

  const bytes = row.data instanceof ArrayBuffer ? new Uint8Array(row.data) : new Uint8Array(row.data);
  return new Response(bytes, {
  headers: {
    "Content-Type": row.mime || "application/pdf",
    "Content-Disposition": `inline; filename="${row.name || "file.pdf"}"`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "public, max-age=31536000, immutable"
  }
});
}