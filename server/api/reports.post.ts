import { defineHandler, HTTPError } from "nitro";
import { start } from "workflow/api";
import { z } from "zod";
import { anthropicApiKey, reportModel } from "../lib/env.ts";
import { adminDb, getUserId } from "../lib/supabase.ts";
import { generateReport } from "../workflows/generate-report.ts";

const bodySchema = z.object({
  sessionId: z.guid(),
  kind: z.enum(["report", "canonical"]).default("report"),
});

/** DB 함수 start_report_run이 던지는 오류와 HTTP 상태 */
const REJECTIONS: Record<string, number> = {
  not_allowed: 403,
  already_running: 409,
  not_enough_submissions: 409,
  no_report: 409,
  report_outdated: 409,
  too_long: 409,
  daily_limit: 429,
  daily_limit_user: 429,
  daily_limit_service: 429,
};

const fail = (status: number, code: string) => new HTTPError({ status, message: code });

/** 비교 리포트나 팀 정본 만들기를 시작한다. 진행 상태는 화면이 report_runs에서 읽는다. */
export default defineHandler(async (event) => {
  const userId = await getUserId(event.req.headers.get("authorization"));
  if (!userId) throw fail(401, "not_signed_in");

  const body = bodySchema.safeParse(await event.req.json().catch(() => null));
  if (!body.success) throw fail(400, "invalid_request");

  // 키가 없으면 실행 횟수를 쓰기 전에 멈춘다.
  try {
    anthropicApiKey();
  } catch (error) {
    console.error("[report]", (error as Error).message);
    throw fail(500, "ai_config");
  }

  const db = adminDb();
  const { data, error } = await db.rpc("start_report_run", {
    p_session_id: body.data.sessionId,
    p_user_id: userId,
    p_model: reportModel(),
    p_kind: body.data.kind,
  });
  if (error) {
    const status = REJECTIONS[error.message];
    if (status) throw fail(status, error.message);
    console.error("[report] start_report_run", error.code);
    throw fail(500, "start_failed");
  }

  const runId = z.string().parse(data);
  try {
    await start(generateReport, [runId]);
  } catch (cause) {
    console.error("[report] workflow start", runId, (cause as Error).name);
    await db
      .from("report_runs")
      .update({ status: "failed", error_code: "not_started", finished_at: new Date() })
      .eq("id", runId);
    throw fail(500, "start_failed");
  }
  return { runId };
});
