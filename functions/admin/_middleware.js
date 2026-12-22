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

export async function verifySessionCookie(request, env) {
  if (!env.ADMIN_TOKEN) return false;
  const cookieHeader = request.headers.get("Cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`));
  if (!match) return false;

  const [expStr, sig] = match[1].split(".");
  const exp = Number(expStr);
  if (!exp || Date.now() > exp) return false;

  const expected = await signValue(`admin:${exp}`, env.ADMIN_TOKEN);
  return timingSafeEqual(sig, expected);
}

function loginPage(errorMsg = "") {
  return new Response(
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Admin Login</title>
  <style>
    body { margin:0; min-height:100vh; display:grid; place-items:center; background:#0b0d10; color:#eef2f6; font-family:system-ui,sans-serif; }
    form { width:min(92vw,360px); padding:24px; border:1px solid #26303a; border-radius:12px; background:#12161b; display:grid; gap:12px; }
    h1 { margin:0 0 4px; font-size:1.2rem; }
    input { padding:10px 12px; border-radius:8px; border:1px solid #2f3a46; background:#0b0d10; color:#fff; }
    button { padding:10px 12px; border:0; border-radius:8px; background:#d7f66a; color:#0b0d10; font-weight:700; cursor:pointer; }
    .err { color:#ff7b7b; font-size:0.9rem; margin:0; }
  </style>
</head>
<body>
  <form method="POST" action="/admin/login">
    <h1>Admin Access</h1>
    ${errorMsg ? `<p class="err">${errorMsg}</p>` : ""}
    <input type="password" name="token" placeholder="Enter Admin secret" required autofocus />
    <button type="submit">Unlock Admin</button>
  </form>
</body>
</html>`,
    { status: 401, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);

  // Let the login & logout endpoints handle themselves
  if (url.pathname === "/admin/login" || url.pathname === "/admin/logout") {
    return next();
  }

  const authed = await verifySessionCookie(request, env);

  // API routes return JSON 401 (also allow Bearer token for direct API calls)
  if (url.pathname.startsWith("/admin/api/")) {
    const auth = request.headers.get("Authorization") || "";
    const bearerOk = env.ADMIN_TOKEN && timingSafeEqual(auth, `Bearer ${env.ADMIN_TOKEN}`);
    if (!authed && !bearerOk) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    return next();
  }

  // Admin page routes require the session cookie
  if (!authed) {
    return loginPage();
  }

  return next();
}