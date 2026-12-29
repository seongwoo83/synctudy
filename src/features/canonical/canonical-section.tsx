import { useQuery } from "@tanstack/react-query";
import { reportQuery } from "@/features/reports/api";
import { RunSection } from "@/features/reports/run-section";
import type { Submission } from "@/features/sessions/api";
import { useCanonical } from "./use-canonical";

type Props = {
  teamId: string;
  sessionId: string;
  isOwner: boolean;
  submissions: Submission[];
};

/** 정본은 리포트에서 찾은 의견 차이를 참고해 만들므로 리포트가 있을 때만 보여준다. */
export function CanonicalSection({ teamId, sessionId, isOwner, submissions }: Props) {
  const report = useQuery(reportQuery(teamId, sessionId));
  const { canonical, state, requestStart } = useCanonical(teamId, sessionId);
  if (!report.data) return null;
  return (
    <RunSection
      title="팀 정본"
      link={{ to: `/teams/${teamId}/sessions/${sessionId}/canonical`, label: "정본 보기" }}
      startLabel="정본 만들기"
      saved={canonical}
      state={state}
      isOwner={isOwner}
      isReady={submissions.length >= 2}
      submissions={submissions}
      onStart={requestStart}
    >
      각자 쓴 정리를 문서 하나로 모아요. 문장마다 누가 쓴 내용인지 원문이 붙어요.
      {!isOwner && " 운영자가 만들 수 있어요."}
    </RunSection>
  );
}
