import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { useSession } from "@/features/auth/use-session";
import { CanonicalSection } from "@/features/canonical/canonical-section";
import { type Report, uniqueConcepts } from "@/features/reports/report";
import {
  ConceptCard,
  CoverageTable,
  DifferenceCard,
  type NameOf,
  QuestionList,
} from "@/features/reports/report-parts";
import { RunNotice } from "@/features/reports/run-section";
import { useReport } from "@/features/reports/use-report";
import { hasChanged } from "@/features/reports/use-run";
import { sessionQuery, submissionsQuery } from "@/features/sessions/api";
import { membersQuery } from "@/features/teams/api";
import { formatTime } from "@/shared/lib/date";
import { Button } from "@/shared/ui/button";
import { ErrorNotice, Loading } from "@/shared/ui/feedback";
import list from "@/shared/ui/list.module.scss";
import { Page, Section } from "@/shared/ui/page";
import styles from "./report.module.scss";

function ReportBody({ report, nameOf }: { report: Report; nameOf: NameOf }) {
  const unique = uniqueConcepts(report);
  const shared = report.concepts.filter((concept) => !unique.includes(concept));
  return (
    <>
      <Section title="다르게 이해한 점">
        {report.differences.length === 0 && (
          <p className={list.empty}>서로 다르게 설명한 내용을 찾지 못했어요.</p>
        )}
        <div className={styles.cards}>
          {report.differences.map((difference) => (
            <DifferenceCard
              key={`${difference.concept}:${difference.a.quote}:${difference.b.quote}`}
              difference={difference}
              nameOf={nameOf}
            />
          ))}
        </div>
      </Section>

      <Section title="누가 무엇을 다뤘나">
        <CoverageTable report={report} nameOf={nameOf} />
      </Section>

      {unique.length > 0 && (
        <Section title="한 사람만 쓴 내용">
          <div className={styles.cards}>
            {unique.map((concept) => (
              <ConceptCard key={concept.name} concept={concept} nameOf={nameOf} />
            ))}
          </div>
        </Section>
      )}

      {report.questions.length > 0 && (
        <Section title="함께 확인할 질문">
          <QuestionList questions={report.questions} />
        </Section>
      )}

      {shared.length > 0 && (
        <Section title="개념별 원문">
          <div className={styles.cards}>
            {shared.map((concept) => (
              <ConceptCard key={concept.name} concept={concept} nameOf={nameOf} />
            ))}
          </div>
        </Section>
      )}
    </>
  );
}

export function ReportPage() {
  const { teamId = "", sessionId = "" } = useParams();
  const myId = useSession()?.user.id;
  const session = useQuery(sessionQuery(teamId, sessionId));
  const members = useQuery(membersQuery(teamId));
  const submissions = useQuery(submissionsQuery(teamId, sessionId));
  const { report, state, requestStart } = useReport(teamId, sessionId);

  const back = {
    to: `/teams/${teamId}/sessions/${sessionId}`,
    label: session.data?.title ?? "회차로",
  };

  const failed = [report, members].find((query) => query.isLoadingError);
  if (failed) {
    return (
      <Page title="비교 리포트" back={back}>
        <ErrorNotice
          error={failed.error}
          onRetry={() => {
            void report.refetch();
            void members.refetch();
          }}
        >
          리포트를 불러오지 못했어요.
        </ErrorNotice>
      </Page>
    );
  }
  if (report.data === undefined || !members.data) {
    return (
      <Page title="비교 리포트" back={back}>
        <Loading />
      </Page>
    );
  }
  const isOwner = members.data.some(({ user_id, role }) => user_id === myId && role === "owner");
  if (report.data === null) {
    return (
      <Page title="비교 리포트" back={back}>
        <RunNotice state={state} isOwner={isOwner} />
        {!state.isMaking && <p>아직 만든 리포트가 없어요. 회차 화면에서 만들 수 있어요.</p>}
      </Page>
    );
  }

  const names = new Map(members.data.map((m) => [m.user_id, m.profiles.display_name]));
  const nameOf: NameOf = (author) =>
    names.has(author) ? (names.get(author) ?? "이름 없음") : "팀을 나간 멤버";
  const changed = submissions.data !== undefined && hasChanged(report.data, submissions.data);

  return (
    <Page
      title="비교 리포트"
      back={back}
      meta={
        <p>
          {formatTime(report.data.finished_at)}에 AI가 만들었어요. 인용은 원문과 대조했지만, 묶음과
          설명은 틀릴 수 있어요.
        </p>
      }
      action={
        isOwner && (
          <Button isDisabled={!state.canStart} onPress={requestStart}>
            다시 만들기
          </Button>
        )
      }
    >
      <RunNotice state={state} isOwner={isOwner} />
      {changed && !state.isMaking && (
        <p className={list.empty}>
          리포트를 만든 뒤 바뀐 정리가 있어요.
          {isOwner ? " 다시 만들면 반영돼요." : " 운영자가 다시 만들면 반영돼요."}
        </p>
      )}
      <ReportBody report={report.data.report} nameOf={nameOf} />
      {/* 리포트를 다 읽은 자리에서 다음 단계인 정본으로 이어 간다. */}
      {submissions.data && (
        <CanonicalSection
          teamId={teamId}
          sessionId={sessionId}
          isOwner={isOwner}
          submissions={submissions.data}
        />
      )}
    </Page>
  );
}
