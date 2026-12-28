import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { useSession } from "@/features/auth/use-session";
import {
  type Concept,
  coverageOf,
  plainQuote,
  type Report,
  uniqueConcepts,
} from "@/features/reports/report";
import { ReportNotice } from "@/features/reports/report-section";
import { hasChanged, useReport } from "@/features/reports/use-report";
import { sessionQuery, submissionsQuery } from "@/features/sessions/api";
import { membersQuery } from "@/features/teams/api";
import { formatTime } from "@/shared/lib/date";
import { Button } from "@/shared/ui/button";
import { ErrorNotice, Loading } from "@/shared/ui/feedback";
import { CheckIcon } from "@/shared/ui/icons";
import list from "@/shared/ui/list.module.scss";
import { Page, Section } from "@/shared/ui/page";
import styles from "./report.module.scss";

type NameOf = (author: string) => string;

const RELATIONS = {
  conflict: "서로 맞지 않아요",
  complementary: "서로 다른 면을 말해요",
  unclear: "확인이 필요해요",
};

function Quote({ name, quote }: { name: string; quote: string }) {
  return (
    <figure className={styles.quote}>
      <figcaption>{name}</figcaption>
      <blockquote>{plainQuote(quote)}</blockquote>
    </figure>
  );
}

function CoverageTable({ report, nameOf }: { report: Report; nameOf: NameOf }) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: 키보드로도 표를 옆으로 스크롤할 수 있어야 한다.
    <section className={styles.scroll} aria-label="개념별로 누가 다뤘는지" tabIndex={0}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">개념</th>
            {report.authors.map((author) => (
              <th key={author} scope="col">
                {nameOf(author)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {report.concepts.map((concept) => (
            <tr key={concept.name}>
              <th scope="row">{concept.name}</th>
              {report.authors.map((author) => (
                <td key={author}>
                  <CoverageCell concept={concept} author={author} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function CoverageCell({ concept, author }: { concept: Concept; author: string }) {
  switch (coverageOf(concept, author)) {
    case "covered":
      return (
        <span className={styles.covered}>
          <CheckIcon />
          다룸
        </span>
      );
    case "unsure":
      return "모르겠다고 씀";
    case "missing":
      return "언급 없음";
  }
}

function ConceptCard({ concept, nameOf }: { concept: Concept; nameOf: NameOf }) {
  return (
    <article className={styles.card}>
      <h3>{concept.name}</h3>
      <div className={styles.quotes}>
        {concept.mentions.map(({ author, quote }) => (
          <Quote key={`${author}:${quote}`} name={nameOf(author)} quote={quote} />
        ))}
      </div>
    </article>
  );
}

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
          {report.differences.map(({ concept, relation, a, b, note }) => (
            <article key={`${concept}:${a.quote}:${b.quote}`} className={styles.card}>
              <div className={styles.cardHead}>
                <h3>{concept}</h3>
                <span
                  className={
                    relation === "conflict"
                      ? `${styles.relation} ${styles.conflict}`
                      : styles.relation
                  }
                >
                  {RELATIONS[relation]}
                </span>
              </div>
              <div className={`${styles.quotes} ${styles.pair}`}>
                <Quote name={nameOf(a.author)} quote={a.quote} />
                <Quote name={nameOf(b.author)} quote={b.quote} />
              </div>
              {note && <p>AI 설명: {note}</p>}
            </article>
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
          <ol className={styles.questions}>
            {report.questions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ol>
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
  const state = useReport(teamId, sessionId);
  const { report, isMaking, requestStart } = state;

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
        <ReportNotice state={state} isOwner={isOwner} />
        {!isMaking && <p>아직 만든 리포트가 없어요. 회차 화면에서 만들 수 있어요.</p>}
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
          <Button isDisabled={isMaking} onPress={requestStart}>
            다시 만들기
          </Button>
        )
      }
    >
      <ReportNotice state={state} isOwner={isOwner} />
      {changed && !isMaking && (
        <p className={list.empty}>
          리포트를 만든 뒤 바뀐 정리가 있어요.
          {isOwner ? " 다시 만들면 반영돼요." : " 운영자가 다시 만들면 반영돼요."}
        </p>
      )}
      <ReportBody report={report.data.report} nameOf={nameOf} />
    </Page>
  );
}
