import { analyze, markFailed } from "../lib/report-steps.ts";

/**
 * 실행 기록에 남지 않도록 정리 원문은 주고받지 않고 실행 id만 넘긴다.
 * 단계마다 따로 실행되고, 실패하면 자동으로 다시 시도한다.
 */
export async function generateReport(runId: string) {
  "use workflow";

  try {
    await analyze(runId);
  } catch {
    await markFailed(runId);
  }
}
