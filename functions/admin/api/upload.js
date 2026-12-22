import { isAuthorized, json } from "../../_lib.js";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_BYTES = 750 * 1024; // ~750 KB limit per image so D1 stays fast and under limits
export async function onRequestPost({ request, env }) {
  const auth = request.headers.get("Authorization") || "";
  if (!env.ADMIN_TOKEN || auth !== `Bearer ${env.ADMIN_TOKEN}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  if (!file || typeof file === "string") {
    return Response.json({ error: "No file uploaded." }, { status: 400 });
  }

  const lowerName = (file.name || "").toLowerCase();
  const isImage = ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type);
  const isPdf = file.type === "application/pdf" || lowerName.endsWith(".pdf");
  const isDoc =
    file.type === "application/msword" ||
    file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lowerName.endsWith(".doc") ||
    lowerName.endsWith(".docx");

  if (!isImage && !isPdf && !isDoc) {
    return Response.json(
      { error: "Only JPG, PNG, WebP, GIF images, PDF, or DOC/DOCX files are allowed." },
      { status: 400 }
    );
  }

  const MAX_BYTES = 2 * 1024 * 1024;
  if (file.size > MAX_BYTES) {
    return Response.json({ error: "File exceeds the 2 MB D1 limit." }, { status: 413 });
  }

  const id = crypto.randomUUID();
  const mime = isPdf
    ? "application/pdf"
    : file.type || "application/octet-stream";
  const bytes = new Uint8Array(await file.arrayBuffer());

  await env.DB.prepare(
    "INSERT INTO files (id, name, mime, data, created_at) VALUES (?, ?, ?, ?, ?)"
  )
    .bind(id, file.name || "document.pdf", mime, bytes, Date.now())
    .run();

  return Response.json({ url: `/api/files/${id}` });
}