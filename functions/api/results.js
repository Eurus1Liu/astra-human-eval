// GET /api/results — 仅供研究者本地 admin.html 携带 ADMIN_TOKEN 拉取全部云端答卷
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

function checkAuth(request, env) {
  const expected = env.ADMIN_TOKEN;
  if (!expected) return false;
  const auth = request.headers.get("Authorization") || "";
  if (auth === `Bearer ${expected}`) return true;
  const url = new URL(request.url);
  if (url.searchParams.get("token") === expected) return true;
  return false;
}

export async function onRequestGet(context) {
  if (!checkAuth(context.request, context.env)) {
    return new Response(JSON.stringify({ ok: false, error: "Unauthorized" }), {
      status: 401,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
    });
  }
  const db = context.env.DB;
  const { results } = await db
    .prepare("SELECT session_id, rater, result_code, payload_json, total_elapsed_ms, created_at, updated_at FROM submissions ORDER BY updated_at DESC")
    .all();

  return new Response(JSON.stringify({ ok: true, count: results.length, submissions: results }), {
    status: 200,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

export async function onRequestDelete(context) {
  if (!checkAuth(context.request, context.env)) {
    return new Response(JSON.stringify({ ok: false, error: "Unauthorized" }), {
      status: 401,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
    });
  }
  const url = new URL(context.request.url);
  const sid = url.searchParams.get("session_id");
  if (!sid) {
    return new Response(JSON.stringify({ ok: false, error: "Missing session_id" }), {
      status: 400,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
    });
  }
  await context.env.DB.prepare("DELETE FROM submissions WHERE session_id = ?1").bind(sid).run();
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
  });
}
