import { verifySessionCookie } from "./_middleware.js";

const COOKIE_NAME = "portfolio_admin_session";

function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function signValue(value, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function onRequestPost({ request, env }) {
  const formData = await request.formData();
  const submitted = String(formData.get("token") || "").trim();

  if (!env.ADMIN_TOKEN || !timingSafeEqual(submitted, env.ADMIN_TOKEN)) {
    return new Response("Invalid Admin secret. <a href='/admin'>Try again</a>", {
      status: 401,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store"
      }
    });
  }

  const url = new URL(request.url);
  const secureFlag = url.protocol === "https:" ? "; Secure" : "";
  const maxAge = 60 * 60 * 24 * 7; // 7 days
  const exp = Date.now() + 1000 * maxAge;
  const sig = await signValue(`admin:${exp}`, env.ADMIN_TOKEN);
  const cookie = `${COOKIE_NAME}=${exp}.${sig}; Path=/; HttpOnly${secureFlag}; SameSite=Lax; Max-Age=${maxAge}`;

  return new Response(null, {
    status: 302,
    headers: {
      Location: "/admin",
      "Set-Cookie": cookie,
      "Cache-Control": "no-store"
    }
  });
}

export async function onRequestGet({ request, env }) {
  if (await verifySessionCookie(request, env)) {
    return Response.redirect(new URL("/admin", request.url).toString(), 302);
  }
  return Response.redirect(new URL("/admin", request.url).toString(), 302);
}