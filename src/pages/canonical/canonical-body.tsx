import { useId } from "react";
import { isDisputed, splitTopics } from "@/features/canonical/canonical";
import {
  type Doc,
  type DocStatement,
  type DocTopic,
  withoutRemoved,
} from "@/features/canonical/edits";
import type { NameOf } from "@/features/reports/report-parts";
import { Button } from "@/shared/ui/button";
import list from "@/shared/ui/list.module.scss";
import { Section } from "@/shared/ui/page";
import styles from "./canonical.module.scss";
import { Sources } from "./sources";

type StatementsProps = {
  statements: DocStatement[];
  nameOf: NameOf;
  isMarked?: (statement: DocStatement) => boolean;
  isExpanded?: boolean;
};

function Statements({ statements, nameOf, isMarked, isExpanded }: StatementsProps) {
  const id = useId();
  return (
    <ul className={styles.statements}>
      {statements.map((statement) => (
        <li key={statement.key}>
          <p id={`${id}-${statement.key}`}>{statement.text}</p>
          {statement.text !== statement.original && (
            <p className={styles.mark}>팀에서 고친 문장이에요.</p>
          )}
          {isMarked?.(statement) && (
            <p className={styles.mark}>다른 설명도 있어요. 아래 갈리는 내용을 확인해 주세요.</p>
          )}
          <Sources
            statement={statement}
            nameOf={nameOf}
            describedBy={`${id}-${statement.key}`}
            isExpanded={isExpanded}
          />
        </li>
      ))}
    </ul>
  );
}

type Props = {
  doc: Doc;
  nameOf: NameOf;
  isConfirmed: boolean;
  /** 결론을 적을 수 있는 사람에게만 넘긴다. */
  onWriteConclusion?: ((key: string) => void) | undefined;
};

export function CanonicalBody({ doc: rawDoc, nameOf, isConfirmed, onWriteConclusion }: Props) {
  const doc = withoutRemoved(rawDoc);
  const { shared, single } = splitTopics(doc);
  const { issues, questions } = doc;

  const renderTopics = (topics: DocTopic[], isExpanded: boolean) =>
    topics.map(({ title, statements }) => (
      <article key={title} className={styles.card}>
        <h3>{title}</h3>
        <Statements
          statements={statements}
          nameOf={nameOf}
          isMarked={(statement) => isDisputed(doc, statement)}
          isExpanded={isExpanded}
        />
      </article>
    ));

  return (
    <>
      <Section title="여러 사람이 쓴 내용">
        {shared.length === 0 && (
          <p className={list.empty}>두 사람 이상이 같은 내용을 쓴 부분이 없어요.</p>
        )}
        {shared.length > 0 && !isConfirmed && (
          <p>AI가 같은 내용이라고 본 문장이에요. 정말 같은 뜻인지 원문과 함께 확인해 주세요.</p>
        )}
        {/* 확정하기 전에는 원문과 비교하기 쉽게 펼쳐 둔다. */}
        {renderTopics(shared, !isConfirmed)}
      </Section>

      {single.length > 0 && (
        <Section title="한 사람만 쓴 내용">
          <p>다른 사람의 정리로는 확인되지 않은 내용이에요.</p>
          {renderTopics(single, false)}
        </Section>
      )}

      {issues.length > 0 && (
        <Section title="설명이 갈리는 내용">
          <p>AI는 어느 쪽이 맞는지 정하지 않아요. 결론은 팀에서 적은 거예요.</p>
          {issues.map(({ key, title, positions, conclusion }) => (
            <article key={key} className={styles.card}>
              <h3>{title}</h3>
              <Statements statements={positions} nameOf={nameOf} />
              <div className={styles.conclusion}>
                <h4>팀의 결론</h4>
                <p>{conclusion || "아직 결론이 없어요."}</p>
                {!conclusion && onWriteConclusion && (
                  <Button
                    className={styles.write ?? ""}
                    aria-label={`${title} 결론 적기`}
                    onPress={() => onWriteConclusion(key)}
                  >
                    결론 적기
                  </Button>
                )}
              </div>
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
