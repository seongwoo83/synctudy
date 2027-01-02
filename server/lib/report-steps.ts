import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { FatalError, RetryableError } from "workflow";
import { z } from "zod";
import { reportSchema } from "../../src/features/reports/report.ts";
import { analysisSchema, buildPrompt, SYSTEM_PROMPT, verifyAnalysis } from "./analysis.ts";
import { keyProblem } from "./api-key.ts";
import {
  buildCanonicalPrompt,
  CANONICAL_PROMPT,
  canonicalDraftSchema,
  currentConflicts,
  verifyCanonical,
} from "./canonical.ts";
import { freeApiKey } from "./env.ts";
import { numberSentences, type Sentence } from "./sentences.ts";
import { adminDb } from "./supabase.ts";

const runSchema = z.object({
  session_id: z.string(),
  kind: z.enum(["report", "canonical"]),
  model: z.string(),
  // 이전 실행에는 없다.
  paid_by: z.enum(["free", "team"]).nullable(),
});
const submissionsSchema = z.array(
  z.object({ id: z.string(), author_id: z.string(), body: z.string(), updated_at: z.string() }),
);

type ErrorCode =
  | "ai_config"
  | "ai_key_missing"
  | "ai_key_invalid"
  | "ai_credit"
  | "ai_busy"
  | "ai_error"
  | "ai_refused"
  | "timed_out"
  | "save_failed"
  | "too_long"
  | "output_limit"
  | "unverified";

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

function toReportError(error: unknown, isTeamKey: boolean): ReportError {
  if (error instanceof ReportError) return error;
  // 운영자가 고칠 수 있는 문제는 따로 알린다. 무료로 제공하는 키의 문제는 운영자가 고칠 수 없다.
  const problem = keyProblem(error);
  if (problem) return new ReportError(isTeamKey ? problem : "ai_config", false);
  // 오래 걸린 요청은 다시 해도 오래 걸리고 비용만 두 번 든다.
  if (
    error instanceof Anthropic.APIUserAbortError ||
    error instanceof Anthropic.APIConnectionTimeoutError
  ) {
    return new ReportError("timed_out", false);
  }
  if (error instanceof Anthropic.APIConnectionError) return new ReportError("ai_busy", true);
  if (error instanceof Anthropic.APIError) {
    const status = error.status ?? 500;
    if (status === 413) return new ReportError("too_long", false);
    if (status === 408 || status === 409 || status === 429 || status >= 500) {
      return new ReportError("ai_busy", true);
    }
    // 없는 모델, 잘못된 요청
    return new ReportError("ai_config", false);
  }
  return new ReportError("ai_error", true);
}

type Ai = { model: string; apiKey: string };

type Question<T extends z.ZodType> = {
  system: string;
  prompt: string;
  schema: T;
  /** AI가 답하기 전에 생각하는 정도. 정하지 않으면 모델의 기본값(medium)을 쓴다. */
  effort?: "low";
};

async function askClaude<T extends z.ZodType>({ model, apiKey }: Ai, question: Question<T>) {
  // 다시 시도하는 일은 워크플로가 맡는다. 한 단계가 서버 제한(300초)을 넘지 않게 먼저 끊는다.
  const client = new Anthropic({ apiKey, maxRetries: 0, timeout: 240_000 });
  // 형식만 넘긴다. SDK의 자동 해석을 쓰면 잘린 응답에서 stop_reason을 보기 전에 오류가 난다.
  const { type, schema } = zodOutputFormat(question.schema);
  const message = await client.messages
    .stream(
      {
        model,
        // 생각하는 데 쓴 토큰도 포함된다. 모자라면 답을 쓰기도 전에 끝난다.
        max_tokens: 64_000,
        system: question.system,
        messages: [{ role: "user", content: question.prompt }],
        output_config: { format: { type, schema }, effort: question.effort },
      },
      { signal: AbortSignal.timeout(240_000) },
    )
    .finalMessage();

  if (message.stop_reason === "refusal") throw new ReportError("ai_refused", false);
  if (message.stop_reason === "max_tokens") throw new ReportError("output_limit", false);
  if (message.stop_reason === "model_context_window_exceeded") {
    throw new ReportError("too_long", false);
  }
  const text = message.content.map((block) => (block.type === "text" ? block.text : "")).join("");
  return { answer: question.schema.parse(JSON.parse(text)), usage: message.usage };
}

/** 끝내 실패하면 화면에 보여줄 이유로 남긴다. */
async function recordError(runId: string, code: ErrorCode): Promise<void> {
  console.error("[report] analyze", runId, code);
  await adminDb()
    .from("report_runs")
    .update({ error_code: code })
    .eq("id", runId)
    .eq("status", "running");
}

/** 이 실행에 쓸 키. 워크플로의 실행 기록에 남지 않도록 단계 안에서만 쓰고 돌려주지 않는다. */
async function loadApiKey(runId: string, isTeamKey: boolean): Promise<string> {
  if (!isTeamKey) {
    try {
      return freeApiKey();
    } catch {
      throw new ReportError("ai_config", false);
    }
  }
  const { data, error } = await adminDb().rpc("read_ai_key", { p_run_id: runId });
  if (error) throw new Error(`read_ai_key ${error.code}`);
  // 만들기를 누른 뒤 키를 지웠다. 무료로 제공하는 키를 대신 쓰지 않는다.
  if (typeof data !== "string") throw new ReportError("ai_key_missing", false);
  return data;
}

async function makeReport(ai: Ai, sentences: Sentence[], authors: string[]) {
  const { answer, usage } = await askClaude(ai, {
    system: SYSTEM_PROMPT,
    prompt: buildPrompt(sentences),
    schema: analysisSchema,
  });
  return { result: verifyAnalysis(answer, sentences, authors), usage };
}

async function makeCanonical(ai: Ai, sentences: Sentence[], sessionId: string) {
  const { data, error } = await adminDb()
    .from("report_runs")
    .select("report")
    .eq("session_id", sessionId)
    .eq("kind", "report")
    .eq("status", "succeeded")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  if (error) throw new Error(`report_runs ${error.code}`);
  const conflicts = currentConflicts(reportSchema.parse(data.report), sentences);

  const { answer, usage } = await askClaude(ai, {
    system: CANONICAL_PROMPT,
    prompt: buildCanonicalPrompt(sentences, conflicts),
    schema: canonicalDraftSchema,
    // 문장이 많으면 생각하는 데만 수만 토큰을 쓰기도 한다. 비교해 보니 줄여도 품질은 비슷했다.
    effort: "low",
  });
  return { result: verifyCanonical(answer, sentences, conflicts), usage };
}

/** 정리를 읽어 AI로 리포트나 정본을 만들고, 확인된 인용만 저장한다. */
export async function analyze(runId: string): Promise<void> {
  "use step";

  const db = adminDb();
  const started = await db
    .from("report_runs")
    .update({ status: "running" })
    .eq("id", runId)
    .in("status", ["queued", "running"])
    .select("session_id, kind, model, paid_by")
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

  const isTeamKey = run.paid_by === "team";
  let result: Record<string, unknown>;
  try {
    const ai = { model: run.model, apiKey: await loadApiKey(runId, isTeamKey) };
    const sentences = numberSentences(
      submissions.map(({ author_id, body }) => ({ author: author_id, body })),
    );
    const { result: report, usage } =
      run.kind === "canonical"
        ? await makeCanonical(ai, sentences, run.session_id)
        : await makeReport(
            ai,
            sentences,
            submissions.map(({ author_id }) => author_id),
          );
    if (!report) throw new ReportError("unverified", true);
    result = {
      status: "succeeded",
      error_code: null,
      report,
      sources: submissions.map(({ id, updated_at }) => ({ id, updated_at })),
      input_tokens: usage.input_tokens,
      output_tokens: usage.output_tokens,
      finished_at: new Date(),
    };
  } catch (error) {
    const { code, retry } = toReportError(error, isTeamKey);
    await recordError(runId, code);
    if (!retry) throw new FatalError(code);
    throw new RetryableError(code, { retryAfter: code === "ai_busy" ? "20s" : "1s" });
  }

  // 저장에 실패했다고 AI를 다시 부르지 않도록 저장만 몇 번 더 해 본다.
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const saved = await db
      .from("report_runs")
      .update(result)
      .eq("id", runId)
      .eq("status", "running");
    if (!saved.error) return;
    await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
  }
  await recordError(runId, "save_failed");
  throw new FatalError("save_failed");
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
