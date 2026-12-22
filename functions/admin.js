export async function onRequestGet({ env, request }) {
  const url = new URL(request.url);
  url.pathname = "/";

  const assetResponse = await env.ASSETS.fetch(new Request(url.toString(), request));
  const headers = new Headers(assetResponse.headers);
  headers.set("Cache-Control", "no-store, private");
  headers.set("Vary", "Cookie");

  return new Response(assetResponse.body, {
    status: assetResponse.status,
    headers
  });
}