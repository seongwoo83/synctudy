import { Link } from "react-router";
import type { Submission } from "@/features/sessions/api";
import { formatTime } from "@/shared/lib/date";
import { Button } from "@/shared/ui/button";
import { ErrorNotice, Loading } from "@/shared/ui/feedback";
import { ForwardIcon } from "@/shared/ui/icons";
import list from "@/shared/ui/list.module.scss";
import { Section } from "@/shared/ui/page";
import { hasChanged, reasonFor, useReport } from "./use-report";

type NoticeProps = { state: ReturnType<typeof useReport>; isOwner: boolean };

/** 만드는 중이거나 실패했을 때의 안내. 실패는 다시 만들 수 있는 운영자에게만 알린다. */
export function ReportNotice({ state: { run, start, isMaking }, isOwner }: NoticeProps) {
  if (isMaking) {
    return (
      <p role="status" className={list.empty}>
        리포트를 만들고 있어요. 보통 1~3분 걸리고, 화면을 떠나도 계속 만들어요.
      </p>
    );
  }
  if (!isOwner) return null;
  if (start.error) {
    return (
      <ErrorNotice>
        {reasonFor("code" in start.error ? String(start.error.code) : null)}
      </ErrorNotice>
    );
  }
  if (run.data && run.data.status !== "succeeded") {
    const code = run.data.status === "failed" ? run.data.error_code : "timed_out";
    return <ErrorNotice>{reasonFor(code)}</ErrorNotice>;
  }
  return null;
}

type Props = {
  teamId: string;
  sessionId: string;
  isOwner: boolean;
  submissions: Submission[];
};

/** 회차 화면에 보이는 비교 리포트의 상태와 입구 */
export function ReportSection({ teamId, sessionId, isOwner, submissions }: Props) {
  const state = useReport(teamId, sessionId);
  const { run, report, isMaking, requestStart } = state;
  const canCompare = submissions.length >= 2;
  const failed = [run, report].find((query) => query.isLoadingError);

  if (failed) {
    return (
      <Section title="비교 리포트">
        <ErrorNotice
          error={failed.error}
          onRetry={() => {
            void run.refetch();
            void report.refetch();
          }}
        >
          리포트 상태를 불러오지 못했어요.
        </ErrorNotice>
      </Section>
    );
  }

  return (
    <Section
      title="비교 리포트"
      action={
        isOwner &&
        !report.data && (
          <Button
            variant="primary"
            isDisabled={!canCompare || isMaking || run.isPending || report.isPending}
            onPress={requestStart}
          >
            리포트 만들기
          </Button>
        )
      }
    >
      {report.isPending && <Loading />}
      <ReportNotice state={state} isOwner={isOwner} />
      {report.data && (
        <Link to={`/teams/${teamId}/sessions/${sessionId}/report`} className={list.row}>
          <span className={list.main}>
            <span className={list.title}>리포트 보기</span>
            <br />
            <span className={list.sub}>
              {formatTime(report.data.finished_at)}에 만듦
              {hasChanged(report.data, submissions) && " · 이후 바뀐 정리가 있어요"}
            </span>
          </span>
          <ForwardIcon />
        </Link>
      )}
      {report.data === null && !isMaking && (
        <p>
          {canCompare
            ? "서로 다르게 이해한 점과 한 사람만 쓴 내용을 AI가 원문을 인용해 정리해요."
            : "정리가 2개 이상 모이면 서로 어떻게 이해했는지 비교할 수 있어요."}
          {canCompare && !isOwner && " 운영자가 만들 수 있어요."}
        </p>
      )}
    </Section>
  );
}
