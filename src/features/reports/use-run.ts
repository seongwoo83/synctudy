import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { aiAccessQuery } from "@/features/ai-key/api";
import type { Submission } from "@/features/sessions/api";
import {
  canonicalQuery,
  isActive,
  latestRunQuery,
  type RunKind,
  reportQuery,
  type Saved,
  startRun,
} from "./api";

/** 리포트나 정본 만들기의 진행 상태. savedId는 지금 화면에 있는 결과의 id (불러오는 중이면 undefined) */
export function useRun(
  teamId: string,
  sessionId: string,
  kind: RunKind,
  savedId: string | null | undefined,
) {
  const queryClient = useQueryClient();
  const run = useQuery(latestRunQuery(teamId, sessionId, kind));
  // 회차마다 리포트와 정본 중 하나만 만들 수 있다.
  const other = useQuery(
    latestRunQuery(teamId, sessionId, kind === "report" ? "canonical" : "report"),
  );

  // 다 만들어지면 새 결과를 가져온다.
  const finishedId = run.data?.status === "succeeded" ? run.data.id : null;
  const isOutdated = finishedId !== null && savedId !== undefined && savedId !== finishedId;
  useEffect(() => {
    if (!isOutdated) return;
    const saved = kind === "report" ? reportQuery : canonicalQuery;
    void queryClient.invalidateQueries({ queryKey: saved(teamId, sessionId).queryKey });
  }, [isOutdated, queryClient, teamId, sessionId, kind]);

  const start = useMutation({
    mutationFn: () => startRun(sessionId, kind),
    onSettled: () => {
      // 무료 횟수가 줄었을 수 있다.
      void queryClient.invalidateQueries({ queryKey: aiAccessQuery(teamId).queryKey });
      // 리포트와 정본의 상태를 함께 갱신한다.
      return queryClient.invalidateQueries({
        queryKey: latestRunQuery(teamId, sessionId, kind).queryKey.slice(0, -1),
      });
    },
  });

  // 다른 탭에서 시작한 실행이 보이거나 끝나면 이전 오류 안내를 지운다.
  const { reset } = start;
  const runState = [run.data, other.data].map((r) => `${r?.id}:${r?.status}`).join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: runState가 바뀔 때만 지운다.
  useEffect(() => reset(), [runState, reset]);

  const isMaking = start.isPending || isActive(run.data);
  const isBlocked = isActive(other.data);
  return {
    run,
    start,
    isMaking,
    /** 같은 회차의 다른 결과(리포트 ↔ 정본)를 만드는 중 */
    isBlocked,
    canStart: !isMaking && !isBlocked && !run.isPending && savedId !== undefined,
  };
}

export type RunState = ReturnType<typeof useRun>;

/** 결과를 만든 뒤 새로 올라오거나 바뀌거나 지워진 정리가 있는지 */
export function hasChanged({ sources }: Saved, submissions: Submission[]): boolean {
  if (sources.length !== submissions.length) return true;
  const versions = new Map(sources.map(({ id, updated_at }) => [id, updated_at]));
  return submissions.some(({ id, updated_at }) => versions.get(id) !== updated_at);
}

const REASONS: Record<string, string> = {
  not_signed_in: "로그인이 만료됐어요. 다시 로그인해 주세요.",
  not_allowed: "운영자만 만들 수 있어요.",
  already_running: "이 회차의 리포트나 정본을 이미 만들고 있어요. 잠시만 기다려 주세요.",
  no_report: "비교 리포트를 먼저 만들어 주세요.",
  report_outdated: "바뀐 정리가 있어요. 비교 리포트를 다시 만든 뒤 정본을 만들어 주세요.",
  not_enough_submissions: "정리가 2개 이상 있어야 비교할 수 있어요.",
  output_limit: "AI가 답을 끝까지 쓰지 못했어요. 다시 만들어 주세요.",
  too_long: "정리가 너무 길어 한 번에 처리할 수 없어요.",
  free_used_up: "무료로 만들 수 있는 횟수를 모두 썼어요. 팀 화면에서 API 키를 등록해 주세요.",
  ai_key_missing: "팀에 등록한 API 키가 없어요. 팀 화면에서 등록해 주세요.",
  ai_key_invalid:
    "팀에 등록한 API 키를 쓸 수 없어요. 지워졌거나 만료됐는지 확인하고 팀 화면에서 바꿔 주세요.",
  ai_credit:
    "등록한 API 키의 계정에 크레딧이 없거나 지출 한도에 닿았어요. Anthropic Console에서 확인해 주세요.",
  daily_limit: "이 팀에서 오늘 만들 수 있는 횟수(20번)를 모두 썼어요. 내일 다시 만들어 주세요.",
  daily_limit_user:
    "오늘 무료로 시도할 수 있는 횟수(10번)를 모두 썼어요. 내일 다시 만들거나 팀 화면에서 API 키를 등록해 주세요.",
  daily_limit_service:
    "오늘은 서비스 전체의 무료 횟수를 모두 썼어요. 내일 다시 만들거나 팀 화면에서 API 키를 등록해 주세요.",
  timed_out: "시간이 너무 오래 걸려 멈췄어요. 다시 만들어 주세요.",
  ai_config: "AI 설정에 문제가 있어요. 서비스 관리자에게 알려 주세요.",
  ai_busy: "AI 서비스가 바빠서 만들지 못했어요. 잠시 뒤 다시 만들어 주세요.",
  ai_refused: "AI가 이 내용의 정리를 거절했어요.",
  unverified: "AI가 원문에 없는 내용을 많이 써서 결과를 버렸어요. 다시 만들어 주세요.",
};

export function reasonFor(code: string | null | undefined): string {
  return REASONS[code ?? ""] ?? "만들지 못했어요. 다시 만들어 주세요.";
}
