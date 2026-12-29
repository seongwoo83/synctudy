import { useQuery } from "@tanstack/react-query";
import { reportQuery } from "@/features/reports/api";
import { RunSection } from "@/features/reports/run-section";
import { hasChanged } from "@/features/reports/use-run";
import type { Submission } from "@/features/sessions/api";
import { versionsQuery } from "./api";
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
  const { data: versions } = useQuery(versionsQuery(teamId, sessionId));
  const confirmed = versions?.find(({ status }) => status === "confirmed");
  const isNewDraft = confirmed && canonical.data && confirmed.run.id !== canonical.data.id;
  const note = confirmed && `${confirmed.version}판 확정${isNewDraft ? " 뒤에 나온 새 초안" : ""}`;
  if (!report.data) return null;
  const isReportOutdated = hasChanged(report.data, submissions);
  return (
    <RunSection
      title="팀 정본"
      link={{ to: `/teams/${teamId}/sessions/${sessionId}/canonical`, label: "정본 보기" }}
      startLabel="정본 만들기"
      saved={canonical}
      state={state}
      isOwner={isOwner}
      isReady={!isReportOutdated}
      submissions={submissions}
      note={note}
      onStart={requestStart}
    >
      각자 쓴 정리를 문서 하나로 모아요. 문장마다 누가 쓴 내용인지 원문이 붙어요.
      {!isOwner && " 운영자가 만들 수 있어요."}
      {isOwner &&
        isReportOutdated &&
        " 리포트를 만든 뒤 바뀐 정리가 있으니 비교 리포트를 먼저 다시 만들어 주세요."}
    </RunSection>
  );
}
