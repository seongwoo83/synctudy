import { z } from "zod/mini";

/**
 * AI 비교 리포트의 저장 형식. 서버가 만들고 화면이 읽는다.
 * author는 작성자의 user id다. AI에는 보내지 않고 서버가 결과에 붙인다.
 */
const quoteSchema = z.object({ author: z.string(), quote: z.string() });

export const reportSchema = z.object({
  authors: z.array(z.string()),
  concepts: z.array(
    z.object({
      name: z.string(),
      // unsure: 본인이 모르겠다거나 의문이라고 직접 쓴 경우
      mentions: z.array(z.extend(quoteSchema, { unsure: z.boolean() })),
    }),
  ),
  differences: z.array(
    z.object({
      concept: z.string(),
      // conflict: 동시에 참일 수 없음, complementary: 서로 다른 면, unclear: 사람이 확인해야 함
      relation: z.enum(["conflict", "complementary", "unclear"]),
      a: quoteSchema,
      b: quoteSchema,
      note: z.string(),
    }),
  ),
  questions: z.array(z.string()),
});

export type Report = z.infer<typeof reportSchema>;
export type Concept = Report["concepts"][number];
export type Difference = Report["differences"][number];

export type Coverage = "covered" | "unsure" | "missing";

/** 언급이 없다는 사실은 AI에게 묻지 않고 여기서 계산한다. */
export function coverageOf({ mentions }: Concept, author: string): Coverage {
  const own = mentions.filter((mention) => mention.author === author);
  if (own.length === 0) return "missing";
  return own.every(({ unsure }) => unsure) ? "unsure" : "covered";
}

/** 인용문에서 제목·목록·강조 같은 마크다운 기호를 뺀다. 저장된 인용은 원문 그대로 둔다. */
export function plainQuote(quote: string): string {
  return quote
    .replace(/^\s*(?:(?:#{1,6}|>|[-*+]|\d{1,9}[.)])\s+)+(?:\[[ xX]\]\s+)?/, "")
    .replace(/(\*\*|__|~~)(?=\S)(.+?)(?<=\S)\1/g, "$2")
    .replace(/`([^`\n]+)`/g, "$1")
    .trim();
}

/** 한 사람만 쓴 개념 */
export function uniqueConcepts({ concepts }: Report): Concept[] {
  return concepts.filter(
    (concept) =>
      new Set(concept.mentions.map(({ author }) => author)).size === 1 &&
      concept.mentions.some(({ unsure }) => !unsure),
  );
}
