import { z } from "zod/mini";
import { plainQuote } from "@/features/reports/report";
import type { Canonical, Statement } from "./canonical";

/**
 * 사람이 고친 부분. AI가 만든 문장과 원문은 바꾸지 않고, 문장의 위치(key)로 짝지어 덮어쓴다.
 * key: 소주제 문장 "t0.1", 쟁점의 입장 "i0.1", 질문 "q0" / 결론의 key는 쟁점 순서 "0"
 */
export const editsSchema = z.object({
  texts: z.record(z.string(), z.string()),
  removed: z.array(z.string()),
  conclusions: z.record(z.string(), z.string()),
});

export type Edits = z.infer<typeof editsSchema>;

export const NO_EDITS: Edits = { texts: {}, removed: [], conclusions: {} };

/** 문장 하나와 결론 하나의 최대 길이 */
export const MAX_TEXT_LENGTH = 1000;

export type DocStatement = Statement & {
  key: string;
  /** AI가 쓴 문장. 사람이 고쳤으면 text와 다르다. */
  original: string;
  isRemoved: boolean;
};
export type DocTopic = { title: string; statements: DocStatement[] };
export type DocIssue = {
  key: string;
  title: string;
  positions: DocStatement[];
  conclusion: string;
};

/** 화면과 파일에 보여줄 정본 */
export type Doc = { topics: DocTopic[]; issues: DocIssue[]; questions: DocStatement[] };

/** AI가 만든 정본에 고친 부분을 합친다. 뺀 문장도 표시만 하고 남겨 둔다. */
export function applyEdits({ topics, issues, questions }: Canonical, edits: Edits): Doc {
  const removed = new Set(edits.removed);
  const convert = (statement: Statement, key: string): DocStatement => {
    // AI가 빠뜨려 원문을 그대로 넣은 문장에만 마크다운 기호가 있다.
    const isQuote = statement.sources.some(({ quote }) => quote === statement.text);
    const original = isQuote ? plainQuote(statement.text) : statement.text;
    const text = edits.texts[key] ?? original;
    return { ...statement, key, original, text, isRemoved: removed.has(key) };
  };
  return {
    topics: topics.map(({ title, statements }, i) => ({
      title,
      statements: statements.map((statement, j) => convert(statement, `t${i}.${j}`)),
    })),
    issues: issues.map(({ title, positions }, i) => ({
      key: String(i),
      title,
      positions: positions.map((position, j) => convert(position, `i${i}.${j}`)),
      conclusion: edits.conclusions[i] ?? "",
    })),
    questions: questions.map((question, i) => convert(question, `q${i}`)),
  };
}

/** 뺀 문장과, 문장이 남지 않은 묶음을 없앤다. */
export function withoutRemoved({ topics, issues, questions }: Doc): Doc {
  const keep = (statements: DocStatement[]) => statements.filter(({ isRemoved }) => !isRemoved);
  return {
    topics: topics
      .map((topic) => ({ ...topic, statements: keep(topic.statements) }))
      .filter(({ statements }) => statements.length > 0),
    issues: issues
      .map((issue) => ({ ...issue, positions: keep(issue.positions) }))
      .filter(({ positions, conclusion }) => positions.length > 0 || conclusion),
    questions: keep(questions),
  };
}

function setEntry(record: Record<string, string>, key: string, value: string, unchanged: string) {
  const { [key]: _previous, ...rest } = record;
  return value === unchanged ? rest : { ...rest, [key]: value };
}

/** 확정하면 고칠 수 없으므로, 결론이 빈 채로 확정하려는지 확인창에서 먼저 알린다. */
export function missingConclusionNotice(doc: Doc): string {
  const count = withoutRemoved(doc).issues.filter(({ conclusion }) => !conclusion.trim()).length;
  return count > 0 ? `설명이 갈리는 내용 ${count}개에 아직 결론이 없어요. ` : "";
}

/** 원래 문장으로 되돌리면 고친 기록도 지운다. */
export function setText(edits: Edits, { key, original }: DocStatement, text: string): Edits {
  return { ...edits, texts: setEntry(edits.texts, key, text, original) };
}

export function setConclusion(edits: Edits, key: string, text: string): Edits {
  return { ...edits, conclusions: setEntry(edits.conclusions, key, text, "") };
}

export function setRemoved(edits: Edits, key: string, isRemoved: boolean): Edits {
  const others = edits.removed.filter((item) => item !== key);
  return { ...edits, removed: isRemoved ? [...others, key] : others };
}

/** 앞뒤 공백을 정리한다. 저장하기 직전에 쓴다. */
export function trimEdits({ texts, removed, conclusions }: Edits): Edits {
  const trim = (record: Record<string, string>) =>
    Object.fromEntries(Object.entries(record).map(([key, text]) => [key, text.trim()]));
  return {
    texts: trim(texts),
    removed: [...removed].sort(),
    conclusions: Object.fromEntries(
      Object.entries(trim(conclusions)).filter(([, text]) => text !== ""),
    ),
  };
}

export function isSameEdits(a: Edits, b: Edits): boolean {
  const normalize = ({ texts, removed, conclusions }: Edits) => {
    const sort = (record: Record<string, string>) =>
      Object.entries(record).sort(([x], [y]) => (x < y ? -1 : 1));
    return JSON.stringify([sort(texts), [...removed].sort(), sort(conclusions)]);
  };
  return normalize(a) === normalize(b);
}

/** 비었거나 너무 긴 문장이 있으면 저장할 수 없다. 뺀 문장은 보지 않는다. */
export function isValidEdits({ texts, removed, conclusions }: Edits): boolean {
  const active = Object.entries(texts).filter(([key]) => !removed.includes(key));
  return (
    active.every(([, text]) => text.trim() !== "" && text.length <= MAX_TEXT_LENGTH) &&
    Object.values(conclusions).every((text) => text.length <= MAX_TEXT_LENGTH)
  );
}
