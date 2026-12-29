import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { useSession } from "@/features/auth/use-session";
import { versionsQuery } from "@/features/canonical/api";
import { useCanonical } from "@/features/canonical/use-canonical";
import { reportQuery } from "@/features/reports/api";
import type { NameOf } from "@/features/reports/report-parts";
import { RunNotice } from "@/features/reports/run-section";
import { hasChanged } from "@/features/reports/use-run";
import { sessionQuery, submissionsQuery } from "@/features/sessions/api";
import { membersQuery } from "@/features/teams/api";
import { ErrorNotice, Loading } from "@/shared/ui/feedback";
import list from "@/shared/ui/list.module.scss";
import { Page } from "@/shared/ui/page";
import { CanonicalView } from "./canonical-view";

export function CanonicalPage() {
  const { teamId = "", sessionId = "" } = useParams();
  const myId = useSession()?.user.id;
  const session = useQuery(sessionQuery(teamId, sessionId));
  const members = useQuery(membersQuery(teamId));
  const submissions = useQuery(submissionsQuery(teamId, sessionId));
  const report = useQuery(reportQuery(teamId, sessionId));
  const versions = useQuery(versionsQuery(teamId, sessionId));
  const { canonical, state, requestStart } = useCanonical(teamId, sessionId);

  const back = {
    to: `/teams/${teamId}/sessions/${sessionId}`,
    label: session.data?.title ?? "회차로",
  };

  const failed = [session, canonical, versions, members].find((query) => query.isLoadingError);
  if (failed) {
    return (
      <Page title="팀 정본" back={back}>
        <ErrorNotice
          error={failed.error}
          onRetry={() => {
            void session.refetch();
            void canonical.refetch();
            void versions.refetch();
            void members.refetch();
          }}
        >
          정본을 불러오지 못했어요.
        </ErrorNotice>
      </Page>
    );
  }
  if (session.data === null) {
    return (
      <Page title="회차를 찾을 수 없어요" back={{ to: "/teams", label: "내 팀" }}>
        <p>주소가 잘못되었거나 참여하지 않은 팀의 회차예요.</p>
      </Page>
    );
  }
  if (canonical.data === undefined || !versions.data || !members.data || !session.data || !myId) {
    return (
      <Page title="팀 정본" back={back}>
        <Loading />
      </Page>
    );
  }
  const isOwner = members.data.some(({ user_id, role }) => user_id === myId && role === "owner");
  if (canonical.data === null) {
    return (
      <Page title="팀 정본" back={back}>
        <RunNotice state={state} isOwner={isOwner} />
        {!state.isMaking && <p>아직 만든 정본이 없어요. 회차 화면에서 만들 수 있어요.</p>}
      </Page>
    );
  }

  const names = new Map(members.data.map((m) => [m.user_id, m.profiles.display_name]));
  const nameOf: NameOf = (author) =>
    names.has(author) ? (names.get(author) ?? "이름 없음") : "팀을 나간 멤버";
  const changed = submissions.data !== undefined && hasChanged(canonical.data, submissions.data);
  // 지금 보여주는 정본이 아니라 가장 최근에 AI가 만든 정본을 기준으로 알린다.
  const isReportOutdated =
    !report.data || !submissions.data || hasChanged(report.data, submissions.data);
  const hasNewReport =
    !!report.data && new Date(report.data.finished_at) > new Date(canonical.data.finished_at);

  function staleNotice(): string | null {
    if (changed && isReportOutdated) {
      return isOwner
        ? "정본을 만든 뒤 바뀐 정리가 있어요. 비교 리포트를 다시 만들면 정본도 다시 만들 수 있어요."
        : "정본을 만든 뒤 바뀐 정리가 있어요.";
    }
    if (changed || hasNewReport) {
      return `정본을 만든 뒤 비교 리포트가 새로 나왔어요. ${isOwner ? "" : "운영자가 "}다시 만들면 반영돼요.`;
    }
    return null;
  }
  const notice = state.isMaking ? null : staleNotice();

  return (
    <CanonicalView
      key={sessionId}
      teamId={teamId}
      sessionId={sessionId}
      sessionTitle={session.data.title}
      userId={myId}
      isOwner={isOwner}
      latestRun={canonical.data}
      versions={versions.data}
      nameOf={nameOf}
      back={back}
      remake={{ isDisabled: !state.canStart || isReportOutdated, onPress: requestStart }}
      notice={
        <>
          <RunNotice state={state} isOwner={isOwner} />
          {notice && <p className={list.empty}>{notice}</p>}
        </>
      }
    />
  );
}
