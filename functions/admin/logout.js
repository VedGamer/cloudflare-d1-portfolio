export async function onRequestPost({ request }) {
  const url = new URL(request.url);
  const secureFlag = url.protocol === "https:" ? "; Secure" : "";
  const cookie = `portfolio_admin_session=; Path=/; HttpOnly${secureFlag}; SameSite=Lax; Max-Age=0`;

  return new Response(null, {
    status: 302,
    headers: {
      Location: "/",
      "Set-Cookie": cookie,
      "Cache-Control": "no-store"
    }
  });
}