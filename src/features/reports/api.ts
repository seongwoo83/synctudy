import { queryOptions } from "@tanstack/react-query";
import { z } from "zod/mini";
import { getAuth, getDb } from "@/shared/api/supabase";
import { reportSchema } from "./report";

const runSchema = z.object({
  id: z.string(),
  status: z.enum(["queued", "running", "succeeded", "failed"]),
  error_code: z.nullable(z.string()),
  created_at: z.string(),
});

const savedReportSchema = z.object({
  id: z.string(),
  finished_at: z.string(),
  sources: z.array(z.object({ id: z.string(), updated_at: z.string() })),
  report: reportSchema,
});

export type ReportRun = z.infer<typeof runSchema>;
export type SavedReport = z.infer<typeof savedReportSchema>;

const isId = (value: string) => z.guid().safeParse(value).success;

/** 가장 최근 실행. 한 번도 만들지 않았으면 null */
async function getLatestRun(sessionId: string): Promise<ReportRun | null> {
  if (!isId(sessionId)) return null;
  const { data, error } = await getDb()
    .from("report_runs")
    .select("id, status, error_code, created_at")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return z.nullable(runSchema).parse(data);
}

/** 가장 최근에 완성된 리포트. 없으면 null */
async function getReport(sessionId: string): Promise<SavedReport | null> {
  if (!isId(sessionId)) return null;
  const { data, error } = await getDb()
    .from("report_runs")
    .select("id, finished_at, sources, report")
    .eq("session_id", sessionId)
    .eq("status", "succeeded")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return z.nullable(savedReportSchema).parse(data);
}

/** 서버가 알려준 이유. code는 화면 문구를 고르는 데 쓴다. */
export class ReportRequestError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

/** 비교 리포트 만들기를 시작한다. 완성되기를 기다리지 않는다. */
export async function startReport(sessionId: string): Promise<void> {
  const { data } = await getAuth().getSession();
  const response = await fetch("/api/reports", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${data.session?.access_token ?? ""}`,
    },
    body: JSON.stringify({ sessionId }),
  });
  if (response.ok) return;
  const body = z.object({ message: z.string() }).safeParse(await response.json().catch(() => null));
  throw new ReportRequestError(body.success ? body.data.message : `HTTP_${response.status}`);
}

const STALE_AFTER = 15 * 60_000;

/** 만드는 중인지. 서버가 멈춰 끝나지 않은 실행은 DB와 같은 기준(15분)으로 끝난 것으로 본다. */
export function isActive(run: ReportRun | null | undefined): boolean {
  return (
    (run?.status === "queued" || run?.status === "running") &&
    Date.now() - new Date(run.created_at).getTime() < STALE_AFTER
  );
}

export const latestRunQuery = (teamId: string, sessionId: string) =>
  queryOptions({
    queryKey: ["teams", teamId, "sessions", sessionId, "report-run"],
    queryFn: () => getLatestRun(sessionId),
    // 만드는 동안에만 상태를 다시 확인한다. 기기 시계가 틀려 오래된 것으로 보여도 결과는 받는다.
    refetchInterval: ({ state: { data } }) => {
      if (data?.status !== "queued" && data?.status !== "running") return false;
      return isActive(data) ? 3000 : 15_000;
    },
  });

export const reportQuery = (teamId: string, sessionId: string) =>
  queryOptions({
    queryKey: ["teams", teamId, "sessions", sessionId, "report"],
    queryFn: () => getReport(sessionId),
  });
