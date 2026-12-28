import { type ReactNode, useEffect, useRef } from "react";
import { hasVerifiedEmail } from "@/features/auth/guards";
import { useSession } from "@/features/auth/use-session";
import { uniqueConcepts } from "@/features/reports/report";
import {
  ConceptCard,
  CoverageTable,
  DifferenceCard,
  type NameOf,
  QuestionList,
} from "@/features/reports/report-parts";
import { ButtonLink } from "@/shared/ui/button";
import styles from "./landing.module.scss";
import { sampleDifference, sampleNotes, sampleReport } from "./sample";

const nameOf: NameOf = (author) => author;

const STEPS = [
  {
    title: "팀을 만들고 초대해요",
    who: "운영자",
    body: "팀을 만든 사람이 운영자가 돼요. 초대 링크를 단체 대화방에 올리면 팀원이 로그인해서 들어와요. 링크는 7일 동안 쓸 수 있어요.",
  },
  {
    title: "회차를 만들어요",
    who: "운영자",
    body: "스터디할 때마다 제목과 날짜를 적어 회차를 하나 만들어요. 정리와 리포트가 회차별로 모여요.",
  },
  {
    title: "각자 정리를 붙여넣어요",
    who: "모두",
    body: "쓰던 메모 앱에서 그대로 복사해 오면 돼요. 마크다운은 제목, 목록, 표, 코드로 바뀌어 보여요. 제출하면 팀원이 바로 읽을 수 있고, 나중에 고칠 수도 있어요.",
  },
  {
    title: "비교 리포트를 만들어요",
    who: "운영자",
    body: "정리가 2개 이상 모이면 버튼 하나로 만들어요. 보통 1~3분 걸리고, 다 되면 팀원 모두가 볼 수 있어요.",
  },
];

const FACTS = [
  {
    question: "AI가 없는 말을 지어내면요?",
    answer:
      "인용이 원문에 실제로 있는지 하나씩 대조해서, 없으면 버려요. 다만 개념을 묶거나 차이를 설명한 문장은 틀릴 수 있으니 원문과 함께 읽어 주세요.",
  },
  {
    question: "누가 맞는지도 알려 주나요?",
    answer: "아니요. 어디가 다른지와 근거 문장만 보여줘요. 답은 팀에서 함께 확인해 주세요.",
  },
  {
    question: "내 정리는 누가 볼 수 있나요?",
    answer:
      "같은 팀원만 볼 수 있고, 나중에 들어온 팀원도 볼 수 있어요. 리포트를 만들 때는 정리 내용이 AI(Anthropic Claude)로 전달돼요. 작성자 이름은 보내지 않지만, 정리 안에 직접 쓴 이름은 그대로 전달돼요.",
  },
  {
    question: "정리를 지우거나 팀을 나가면요?",
    answer:
      "정리를 지워도 이미 만든 리포트의 인용은 남아요. 팀을 나가면 내가 쓴 정리는 팀에 남고, 나는 더 이상 볼 수 없어요. 남기고 싶지 않은 정리는 나가기 전에 지워 주세요.",
  },
  {
    question: "제한이 있나요?",
    answer:
      "정리는 회차마다 한 사람이 하나씩, 20,000자까지 쓸 수 있어요. 리포트는 팀마다 하루에 5번까지 만들 수 있는데, 서비스 전체 한도도 있어 더 일찍 마감될 수 있어요.",
  },
];

function StartLink() {
  const session = useSession();
  // 로그인 상태를 확인하는 동안 눌러도 /login이 알맞은 화면으로 보낸다.
  let [to, label] = ["/login", "시작하기"];
  if (session) {
    [to, label] = hasVerifiedEmail(session.user)
      ? ["/teams", "내 팀으로 가기"]
      : ["/onboarding", "이메일 확인하고 시작하기"];
  }
  return (
    <ButtonLink to={to} variant="primary">
      {label}
    </ButtonLink>
  );
}

type FeatureProps = { title: string; body: string; children: ReactNode };

function Feature({ title, body, children }: FeatureProps) {
  return (
    <div className={styles.feature}>
      <div className={styles.featureText}>
        <h3>{title}</h3>
        <p>{body}</p>
      </div>
      <div className={styles.featureExample}>{children}</div>
    </div>
  );
}

export function LandingPage() {
  const howTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = "Synctudy · 스터디 정리 비교";
  }, []);

  const compared = [sampleDifference.a.quote, sampleDifference.b.quote];

  return (
    <main className={styles.main}>
      <div className={styles.hero}>
        <h1 tabIndex={-1}>
          같이 공부해도 <br />
          이해한 건 서로 달라요
        </h1>
        <p>
          스터디가 끝나면 각자 쓴 정리를 한곳에 모으세요. 어디를 다르게 이해했는지 원문 문장을
          나란히 놓고 보여줘요.
        </p>
        <div className={styles.actions}>
          <StartLink />
          <ButtonLink
            to="#how"
            // 화면은 라우터가 옮긴다. 키보드와 스크린리더도 그 자리에서 이어가게 한다.
            onClick={() => howTitle.current?.focus({ preventScroll: true })}
          >
            사용 방법 보기
          </ButtonLink>
        </div>
      </div>

      <section className={styles.demo}>
        <div className={styles.head}>
          <h2>세 사람의 정리에서 이런 차이를 찾아요</h2>
          <p>예시로 만든 정리와 리포트예요.</p>
        </div>
        <div className={styles.notes}>
          {sampleNotes.map(({ author, lines }) => (
            <article key={author} className={styles.note}>
              <h3>{author}의 정리</h3>
              {lines.map((line) => (
                <p key={line} className={compared.includes(line) ? styles.compared : undefined}>
                  {line}
                </p>
              ))}
            </article>
          ))}
        </div>
        <DifferenceCard difference={sampleDifference} nameOf={nameOf} />
      </section>

      <section id="how" className={styles.section}>
        <div className={styles.head}>
          <h2 ref={howTitle} tabIndex={-1}>
            사용 방법
          </h2>
          <p>운영자 한 명이 준비하면, 팀원은 정리만 붙여넣으면 돼요.</p>
        </div>
        <ol className={styles.steps}>
          {STEPS.map(({ title, who, body }, index) => (
            <li key={title}>
              <span className={styles.number} aria-hidden="true">
                {index + 1}
              </span>
              <div className={styles.stepTitle}>
                <h3>{title}</h3>
                <span className={styles.who}>{who}</span>
              </div>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.section}>
        <div className={styles.head}>
          <h2>리포트에서 더 볼 수 있는 것</h2>
        </div>
        <Feature
          title="누가 무엇을 다뤘나"
          body="개념마다 누가 설명했고, 누가 모르겠다고 썼고, 누구의 정리에 없는지 한눈에 볼 수 있어요."
        >
          <CoverageTable report={sampleReport} nameOf={nameOf} />
        </Feature>
        <Feature
          title="한 사람만 쓴 내용"
          body="나머지가 놓친 내용일 수 있어요. 쓴 사람에게 설명을 부탁해 보세요."
        >
          {uniqueConcepts(sampleReport).map((concept) => (
            <ConceptCard key={concept.name} concept={concept} nameOf={nameOf} />
          ))}
        </Feature>
        <Feature
          title="함께 확인할 질문"
          body="정리를 비교해서 나온 질문이에요. 다음 스터디를 여기서 시작해도 좋아요."
        >
          <QuestionList questions={sampleReport.questions} />
        </Feature>
      </section>

      <section className={styles.section}>
        <div className={styles.head}>
          <h2>쓰기 전에 알아두세요</h2>
        </div>
        <dl className={styles.facts}>
          {FACTS.map(({ question, answer }) => (
            <div key={question}>
              <dt>{question}</dt>
              <dd>{answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={styles.closing}>
        <h2>다음 스터디부터 정리를 모아 보세요</h2>
        <StartLink />
      </section>
    </main>
  );
}
