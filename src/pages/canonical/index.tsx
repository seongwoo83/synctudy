import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { Button as TriggerButton } from "react-aria-components/Button";
import { Disclosure, DisclosurePanel } from "react-aria-components/Disclosure";
import { useParams } from "react-router";
import { useSession } from "@/features/auth/use-session";
import {
  authorsOf,
  type Canonical,
  isDisputed,
  type Statement,
  splitTopics,
  type Topic,
} from "@/features/canonical/canonical";
import { useCanonical } from "@/features/canonical/use-canonical";
import { reportQuery } from "@/features/reports/api";
import { plainQuote } from "@/features/reports/report";
import { type NameOf, Quote } from "@/features/reports/report-parts";
import { RunNotice } from "@/features/reports/run-section";
import { hasChanged } from "@/features/reports/use-run";
import { sessionQuery, submissionsQuery } from "@/features/sessions/api";
import { membersQuery } from "@/features/teams/api";
import { formatTime } from "@/shared/lib/date";
import { Button } from "@/shared/ui/button";
import { ErrorNotice, Loading } from "@/shared/ui/feedback";
import { DownIcon } from "@/shared/ui/icons";
import list from "@/shared/ui/list.module.scss";
import { Page, Section } from "@/shared/ui/page";
import styles from "./canonical.module.scss";

type StatementsProps = {
  statements: Statement[];
  nameOf: NameOf;
  isMarked?: (statement: Statement) => boolean;
  /** 원문을 처음부터 펼쳐 둔다. */
  isExpanded?: boolean;
};

/** 문장과 출처. 이름을 누르면 원문이 펼쳐진다. */
function Statements({ statements, nameOf, isMarked, isExpanded = false }: StatementsProps) {
  const id = useId();
  const namesOf = (statement: Statement) => authorsOf(statement).map(nameOf).join(", ");
  return (
    <ul className={styles.statements}>
      {statements.map((statement, index) => (
        <li key={statement.text}>
          <p id={`${id}-${index}`}>{plainQuote(statement.text)}</p>
          {isMarked?.(statement) && (
            <p className={styles.disputed}>다른 설명도 있어요. 아래 갈리는 내용을 확인해 주세요.</p>
          )}
          <Disclosure defaultExpanded={isExpanded}>
            <TriggerButton
              slot="trigger"
              aria-describedby={`${id}-${index}`}
              aria-label={`출처: ${namesOf(statement)}`}
              className={styles.source ?? ""}
            >
              {namesOf(statement)}
              <DownIcon />
            </TriggerButton>
            <DisclosurePanel>
              <div className={styles.quotes}>
                {statement.sources.map(({ author, quote }) => (
                  <Quote key={`${author}:${quote}`} name={nameOf(author)} quote={quote} />
                ))}
              </div>
            </DisclosurePanel>
          </Disclosure>
        </li>
      ))}
    </ul>
  );
}

type TopicsProps = {
  topics: Topic[];
  canonical: Canonical;
  nameOf: NameOf;
  isExpanded?: boolean;
};

function Topics({ topics, canonical, nameOf, isExpanded }: TopicsProps) {
  return topics.map(({ title, statements }) => (
    <article key={title} className={styles.card}>
      <h3>{title}</h3>
      <Statements
        statements={statements}
        nameOf={nameOf}
        isMarked={(statement) => isDisputed(canonical, statement)}
        isExpanded={isExpanded}
      />
    </article>
  ));
}

function CanonicalBody({ canonical, nameOf }: { canonical: Canonical; nameOf: NameOf }) {
  const { shared, single } = splitTopics(canonical);
  const { issues, questions } = canonical;
  return (
    <>
      <Section title="여러 사람이 쓴 내용">
        {shared.length === 0 && (
          <p className={list.empty}>두 사람 이상이 같은 내용을 쓴 부분을 찾지 못했어요.</p>
        )}
        {shared.length > 0 && (
          <p>AI가 같은 내용이라고 본 문장이에요. 정말 같은 뜻인지 원문과 함께 확인해 주세요.</p>
        )}
        <Topics topics={shared} canonical={canonical} nameOf={nameOf} isExpanded />
      </Section>

      {single.length > 0 && (
        <Section title="한 사람만 쓴 내용">
          <p>아직 다른 사람의 정리로 확인되지 않은 내용이에요.</p>
          <Topics topics={single} canonical={canonical} nameOf={nameOf} />
        </Section>
      )}

      {issues.length > 0 && (
        <Section title="아직 설명이 갈리는 내용">
          <p>어느 쪽이 맞는지는 정하지 않았어요. 팀에서 함께 확인해 주세요.</p>
          {issues.map(({ title, positions }) => (
            <article
              key={`${title}:${positions.map(({ text }) => text).join()}`}
              className={styles.card}
            >
              <h3>{title}</h3>
              <Statements statements={positions} nameOf={nameOf} />
            </article>
          ))}
        </Section>
      )}

      {questions.length > 0 && (
        <Section title="다음에 확인할 질문">
          <div className={styles.card}>
            <Statements statements={questions} nameOf={nameOf} />
          </div>
        </Section>
      )}
    </>
  );
}

export function CanonicalPage() {
  const { teamId = "", sessionId = "" } = useParams();
  const myId = useSession()?.user.id;
  const session = useQuery(sessionQuery(teamId, sessionId));
  const members = useQuery(membersQuery(teamId));
  const submissions = useQuery(submissionsQuery(teamId, sessionId));
  const report = useQuery(reportQuery(teamId, sessionId));
  const { canonical, state, requestStart } = useCanonical(teamId, sessionId);

  const back = {
    to: `/teams/${teamId}/sessions/${sessionId}`,
    label: session.data?.title ?? "회차로",
  };

  const failed = [canonical, members].find((query) => query.isLoadingError);
  if (failed) {
    return (
      <Page title="팀 정본" back={back}>
        <ErrorNotice
          error={failed.error}
          onRetry={() => {
            void canonical.refetch();
            void members.refetch();
          }}
        >
          정본을 불러오지 못했어요.
        </ErrorNotice>
      </Page>
    );
  }
  if (canonical.data === undefined || !members.data) {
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
    <Page
      title="팀 정본"
      back={back}
      meta={
        <p>
          {formatTime(canonical.data.finished_at)}에 AI가 만든 초안이에요. 이름을 누르면 근거가 된
          원문을 볼 수 있어요. 문장은 AI가 다듬은 것이라 원문과 뜻이 다를 수 있어요.
        </p>
      }
      action={
        isOwner && (
          <Button isDisabled={!state.canStart || isReportOutdated} onPress={requestStart}>
            다시 만들기
          </Button>
        )
      }
    >
      <RunNotice state={state} isOwner={isOwner} />
      {notice && <p className={list.empty}>{notice}</p>}
      <CanonicalBody canonical={canonical.data.report} nameOf={nameOf} />
    </Page>
  );
}
