// POST /api/submit — 接收评测者完成 30 组后的自动提交（支持同 sessionId 修改后覆盖更新，支持跨域）
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestPost(context) {
  try {
    const db = context.env.DB;
    if (!db) {
      return new Response(JSON.stringify({ ok: false, error: "DB binding not configured" }), {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
      });
    }

    const body = await context.request.json();
    const sessionId = String(body.sessionId || "").trim().slice(0, 80);
    const resultCode = String(body.resultCode || "").trim();
    const rater = String(body.rater || "anonymous").trim().slice(0, 40) || "anonymous";
    const totalElapsedMs = Number(body.totalElapsedMs) || 0;

    if (!sessionId || !resultCode.startsWith("ASTRA1-") || !Array.isArray(body.records) || body.records.length !== 30) {
      return new Response(JSON.stringify({ ok: false, error: "Invalid submission payload" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
      });
    }

    const now = new Date().toISOString();
    const createdAt = String(body.createdAt || now);
    const payloadStr = JSON.stringify(body);

    await db
      .prepare(
        `INSERT INTO submissions (session_id, rater, result_code, payload_json, total_elapsed_ms, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
         ON CONFLICT(session_id) DO UPDATE SET
           rater = excluded.rater,
           result_code = excluded.result_code,
           payload_json = excluded.payload_json,
           total_elapsed_ms = excluded.total_elapsed_ms,
           updated_at = excluded.updated_at`
      )
      .bind(sessionId, rater, resultCode, payloadStr, totalElapsedMs, createdAt, now)
      .run();

    return new Response(JSON.stringify({ ok: true, sessionId, updatedAt: now }), {
      status: 200,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err) }), {
      status: 500,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
    });
  }
}
