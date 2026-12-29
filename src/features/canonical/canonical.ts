import { z } from "zod/mini";

/**
 * AI가 만든 팀 정본의 저장 형식. 서버가 만들고 화면이 읽는다.
 * 모든 문장에 출처가 하나 이상 있다. author는 작성자의 user id, quote는 원문 문장 전체다.
 */
const statementSchema = z.object({
  text: z.string(),
  sources: z.array(z.object({ author: z.string(), quote: z.string() })),
});

export const canonicalSchema = z.object({
  topics: z.array(z.object({ title: z.string(), statements: z.array(statementSchema) })),
  /** 서로 맞지 않는 설명. 어느 쪽이 맞는지는 정하지 않는다. */
  issues: z.array(z.object({ title: z.string(), positions: z.array(statementSchema) })),
  questions: z.array(statementSchema),
});

export type Canonical = z.infer<typeof canonicalSchema>;
export type Statement = z.infer<typeof statementSchema>;

export function authorsOf({ sources }: Statement): string[] {
  return [...new Set(sources.map(({ author }) => author))];
}

type Issues = { issues: { positions: Statement[] }[] };

/** 설명이 갈리는 내용과 같은 원문을 근거로 쓴 문장인지. 합의된 내용처럼 보이지 않게 표시한다. */
export function isDisputed({ issues }: Issues, { sources }: Statement): boolean {
  const disputed = issues.flatMap(({ positions }) => positions.flatMap((p) => p.sources));
  return sources.some(({ author, quote }) =>
    disputed.some((source) => source.author === author && source.quote === quote),
  );
}

type TopicOf<S extends Statement> = { title: string; statements: S[] };

/** 여러 사람이 쓴 내용과 한 사람만 쓴 내용을 AI에게 묻지 않고 출처로 나눈다. */
export function splitTopics<S extends Statement>({ topics }: { topics: TopicOf<S>[] }) {
  const isShared = (statement: S) => authorsOf(statement).length > 1;
  const filterTopics = (keep: (statement: S) => boolean): TopicOf<S>[] =>
    topics
      .map(({ title, statements }) => ({ title, statements: statements.filter(keep) }))
      .filter(({ statements }) => statements.length > 0);
  return {
    shared: filterTopics(isShared),
    single: filterTopics((statement) => !isShared(statement)),
  };
}
