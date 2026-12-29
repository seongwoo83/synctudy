import type { Submission } from "@/features/sessions/api";
import { RunSection } from "./run-section";
import { useReport } from "./use-report";

type Props = {
  teamId: string;
  sessionId: string;
  isOwner: boolean;
  submissions: Submission[];
};

export function ReportSection({ teamId, sessionId, isOwner, submissions }: Props) {
  const { report, state, requestStart } = useReport(teamId, sessionId);
  const canCompare = submissions.length >= 2;
  return (
    <RunSection
      title="비교 리포트"
      link={{ to: `/teams/${teamId}/sessions/${sessionId}/report`, label: "리포트 보기" }}
      startLabel="리포트 만들기"
      saved={report}
      state={state}
      isOwner={isOwner}
      isReady={canCompare}
      submissions={submissions}
      onStart={requestStart}
    >
      {canCompare
        ? "서로 다르게 이해한 점과 한 사람만 쓴 내용을 AI가 원문을 인용해 정리해요."
        : "정리가 2개 이상 모이면 서로 어떻게 이해했는지 비교할 수 있어요."}
      {canCompare && !isOwner && " 운영자가 만들 수 있어요."}
    </RunSection>
  );
}
