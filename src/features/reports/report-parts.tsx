import { CheckIcon } from "@/shared/ui/icons";
import { type Concept, coverageOf, type Difference, plainQuote, type Report } from "./report";
import styles from "./report-parts.module.scss";

export type NameOf = (author: string) => string;

const RELATIONS = {
  conflict: "서로 맞지 않아요",
  complementary: "서로 다른 면을 말해요",
  unclear: "확인이 필요해요",
};

export function Quote({ name, quote }: { name: string; quote: string }) {
  return (
    <figure className={styles.quote}>
      <figcaption>{name}</figcaption>
      <blockquote>{plainQuote(quote)}</blockquote>
    </figure>
  );
}

export function CoverageTable({ report, nameOf }: { report: Report; nameOf: NameOf }) {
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

export function ConceptCard({ concept, nameOf }: { concept: Concept; nameOf: NameOf }) {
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

type DifferenceCardProps = { difference: Difference; nameOf: NameOf };

export function DifferenceCard({ difference, nameOf }: DifferenceCardProps) {
  const { concept, relation, a, b, note } = difference;
  return (
    <article className={styles.card}>
      <div className={styles.cardHead}>
        <h3>{concept}</h3>
        <span
          className={
            relation === "conflict" ? `${styles.relation} ${styles.conflict}` : styles.relation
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
  );
}

export function QuestionList({ questions }: { questions: string[] }) {
  return (
    <ol className={styles.questions}>
      {questions.map((question) => (
        <li key={question}>{question}</li>
      ))}
    </ol>
  );
}
