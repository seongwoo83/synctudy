import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { Submission } from "@/features/sessions/api";
import { confirm } from "@/shared/ui/confirm";
import { isActive, latestRunQuery, reportQuery, type SavedReport, startReport } from "./api";

export function useReport(teamId: string, sessionId: string) {
  const queryClient = useQueryClient();
  const run = useQuery(latestRunQuery(teamId, sessionId));
  const report = useQuery(reportQuery(teamId, sessionId));

  // 다 만들어지면 새 리포트를 가져온다.
  const finishedId = run.data?.status === "succeeded" ? run.data.id : null;
  const isOutdated =
    finishedId !== null && report.data !== undefined && report.data?.id !== finishedId;
  useEffect(() => {
    if (isOutdated) {
      void queryClient.invalidateQueries({ queryKey: reportQuery(teamId, sessionId).queryKey });
    }
  }, [isOutdated, queryClient, teamId, sessionId]);

  const start = useMutation({
    mutationFn: () => startReport(sessionId),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: latestRunQuery(teamId, sessionId).queryKey }),
  });

  // 다른 탭에서 시작한 실행이 보이거나 끝나면 이전 오류 안내를 지운다.
  const { reset } = start;
  const runState = `${run.data?.id}:${run.data?.status}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: runState가 바뀔 때만 지운다.
  useEffect(() => reset(), [runState, reset]);

  async function requestStart() {
    const confirmed = await confirm({
      title: report.data ? "리포트를 다시 만들까요?" : "비교 리포트를 만들까요?",
      body: "팀원의 정리를 AI(Anthropic Claude)로 보내 비교해요. 이름은 보내지 않지만, 정리 안에 쓴 이름은 그대로 전달돼요. 팀마다 하루에 5번까지 만들 수 있어요.",
      confirmLabel: "만들기",
    });
    if (confirmed) start.mutate();
  }

  return { run, report, start, requestStart, isMaking: start.isPending || isActive(run.data) };
}

/** 리포트를 만든 뒤 새로 올라오거나 바뀌거나 지워진 정리가 있는지 */
export function hasChanged({ sources }: SavedReport, submissions: Submission[]): boolean {
  if (sources.length !== submissions.length) return true;
  const versions = new Map(sources.map(({ id, updated_at }) => [id, updated_at]));
  return submissions.some(({ id, updated_at }) => versions.get(id) !== updated_at);
}

const REASONS: Record<string, string> = {
  not_signed_in: "로그인이 만료됐어요. 다시 로그인해 주세요.",
  not_allowed: "운영자만 리포트를 만들 수 있어요.",
  already_running: "이미 만들고 있어요. 잠시만 기다려 주세요.",
  not_enough_submissions: "정리가 2개 이상 있어야 비교할 수 있어요.",
  too_long: "정리가 너무 길어 한 번에 비교할 수 없어요.",
  daily_limit: "오늘 만들 수 있는 횟수(5번)를 모두 썼어요. 내일 다시 만들어 주세요.",
  daily_limit_user: "오늘 만들 수 있는 횟수(10번)를 모두 썼어요. 내일 다시 만들어 주세요.",
  daily_limit_service:
    "오늘은 서비스 전체에서 만들 수 있는 횟수를 모두 썼어요. 내일 다시 만들어 주세요.",
  timed_out: "시간이 너무 오래 걸려 멈췄어요. 다시 만들어 주세요.",
  ai_config: "AI 설정에 문제가 있어요. 서비스 관리자에게 알려 주세요.",
  ai_busy: "AI 서비스가 바빠서 만들지 못했어요. 잠시 뒤 다시 만들어 주세요.",
  ai_refused: "AI가 이 내용의 비교를 거절했어요.",
  unverified: "AI가 원문과 다른 인용을 해서 결과를 버렸어요. 다시 만들어 주세요.",
};

export function reasonFor(code: string | null | undefined): string {
  return REASONS[code ?? ""] ?? "리포트를 만들지 못했어요. 다시 만들어 주세요.";
}
