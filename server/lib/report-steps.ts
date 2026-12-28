import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { FatalError, RetryableError } from "workflow";
import { z } from "zod";
import {
  type Analysis,
  analysisSchema,
  buildPrompt,
  SYSTEM_PROMPT,
  verifyAnalysis,
} from "./analysis.ts";
import { anthropicApiKey } from "./env.ts";
import { numberSentences } from "./sentences.ts";
import { adminDb } from "./supabase.ts";

const runSchema = z.object({ session_id: z.string(), model: z.string() });
const submissionsSchema = z.array(
  z.object({ id: z.string(), author_id: z.string(), body: z.string(), updated_at: z.string() }),
);

type ErrorCode = "ai_config" | "ai_busy" | "ai_error" | "ai_refused" | "too_long" | "unverified";

/** 오류 메시지에 원문이 섞이지 않도록 정해진 코드만 남긴다. */
class ReportError extends Error {
  readonly code: ErrorCode;
  readonly retry: boolean;

  constructor(code: ErrorCode, retry: boolean) {
    super(code);
    this.code = code;
    this.retry = retry;
  }
}

function toReportError(error: unknown): ReportError {
  if (error instanceof ReportError) return error;
  if (error instanceof Anthropic.APIConnectionError) return new ReportError("ai_busy", true);
  if (error instanceof Anthropic.APIError) {
    const status = error.status ?? 500;
    if (status === 413) return new ReportError("too_long", false);
    if (status === 408 || status === 409 || status === 429 || status >= 500) {
      return new ReportError("ai_busy", true);
    }
    // 잘못된 키, 잔액 부족, 없는 모델
    return new ReportError("ai_config", false);
  }
  return new ReportError("ai_error", true);
}

async function askClaude(model: string, prompt: string) {
  // 다시 시도하는 일은 워크플로가 맡는다. 한 단계가 서버 제한(300초)을 넘지 않게 먼저 끊는다.
  const client = new Anthropic({ apiKey: anthropicApiKey(), maxRetries: 0, timeout: 240_000 });
  const message = await client.messages
    .stream(
      {
        model,
        max_tokens: 32_000,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: prompt }],
        output_config: { format: zodOutputFormat(analysisSchema) },
      },
      { signal: AbortSignal.timeout(240_000) },
    )
    .finalMessage();

  if (message.stop_reason === "refusal") throw new ReportError("ai_refused", false);
  if (
    message.stop_reason === "max_tokens" ||
    message.stop_reason === "model_context_window_exceeded"
  ) {
    throw new ReportError("too_long", false);
  }
  const text = message.content.map((block) => (block.type === "text" ? block.text : "")).join("");
  const analysis: Analysis = analysisSchema.parse(JSON.parse(text));
  return { analysis, usage: message.usage };
}

/** 정리를 읽어 AI로 비교하고, 확인된 인용만 저장한다. */
export async function analyze(runId: string): Promise<void> {
  "use step";

  const db = adminDb();
  const started = await db
    .from("report_runs")
    .update({ status: "running" })
    .eq("id", runId)
    .in("status", ["queued", "running"])
    .select("session_id, model")
    .maybeSingle();
  if (started.error) throw new Error(`report_runs ${started.error.code}`);
  // 이미 끝났거나 회차가 삭제됐다.
  if (!started.data) return;
  const run = runSchema.parse(started.data);

  const loaded = await db
    .from("submissions")
    .select("id, author_id, body, updated_at")
    .eq("session_id", run.session_id)
    .order("created_at");
  if (loaded.error) throw new Error(`submissions ${loaded.error.code}`);
  const submissions = submissionsSchema.parse(loaded.data);

  try {
    const sentences = numberSentences(
      submissions.map(({ author_id, body }) => ({ author: author_id, body })),
    );
    const { analysis, usage } = await askClaude(run.model, buildPrompt(sentences));
    const report = verifyAnalysis(
      analysis,
      sentences,
      submissions.map(({ author_id }) => author_id),
    );
    if (!report) throw new ReportError("unverified", true);

    const saved = await db
      .from("report_runs")
      .update({
        status: "succeeded",
        error_code: null,
        report,
        sources: submissions.map(({ id, updated_at }) => ({ id, updated_at })),
        input_tokens: usage.input_tokens,
        output_tokens: usage.output_tokens,
        finished_at: new Date(),
      })
      .eq("id", runId)
      .eq("status", "running");
    if (saved.error) throw new Error(`report_runs ${saved.error.code}`);
  } catch (error) {
    const { code, retry } = toReportError(error);
    console.error("[report] analyze", runId, code);
    // 끝내 실패하면 markFailed가 이 코드를 화면에 보여줄 이유로 남긴다.
    await db.from("report_runs").update({ error_code: code }).eq("id", runId);
    if (!retry) throw new FatalError(code);
    throw new RetryableError(code, { retryAfter: code === "ai_busy" ? "20s" : "1s" });
  }
}
// 다시 시도할 때마다 AI 비용이 들어 한 번만 더 해 본다.
analyze.maxRetries = 1;

export async function markFailed(runId: string): Promise<void> {
  "use step";

  const { error } = await adminDb()
    .from("report_runs")
    .update({ status: "failed", finished_at: new Date() })
    .eq("id", runId)
    .in("status", ["queued", "running"]);
  if (error) throw new Error(`report_runs ${error.code}`);
}
