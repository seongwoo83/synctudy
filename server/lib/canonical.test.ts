import { describe, expect, it } from "vitest";
import {
  buildCanonicalPrompt,
  type CanonicalDraft,
  currentConflicts,
  verifyCanonical,
} from "./canonical.ts";
import { numberSentences } from "./sentences.ts";

const sentences = numberSentences([
  { author: "user-a", body: "스레드는 힙을 공유한다.\n교착 조건은 4가지다." },
  { author: "user-b", body: "스레드마다 힙을 따로 가진다.\n교착에는 조건이 4가지 있다." },
]);
const cite = (sentence_id: string, quote: string) => ({ sentence_id, quote });
const heapA = cite("P1-1", "힙을 공유한다");
const heapB = cite("P2-1", "힙을 따로 가진다");
const lockA = cite("P1-2", "4가지다");
const lockB = cite("P2-2", "조건이 4가지 있다");
const conflict = {
  concept: "힙",
  a: { author: "user-a", quote: "스레드는 힙을 공유한다." },
  b: { author: "user-b", quote: "스레드마다 힙을 따로 가진다." },
};
const lock = { text: "교착 조건은 4가지다.", sources: [lockA, lockB] };

const verify = (draft: Partial<CanonicalDraft>, conflicts = [conflict]) =>
  verifyCanonical({ topics: [], issues: [], questions: [], ...draft }, sentences, conflicts);

describe("verifyCanonical", () => {
  it("근거를 원문 문장과 작성자로 바꾼다", () => {
    const result = verify({ topics: [{ title: "교착", statements: [lock] }] }, []);
    expect(result?.topics[0]?.statements[0]?.sources).toEqual([
      { author: "user-a", quote: "교착 조건은 4가지다." },
      { author: "user-b", quote: "교착에는 조건이 4가지 있다." },
    ]);
  });

  it("근거가 없거나 지어냈거나 숫자가 다른 문장은 버린다", () => {
    const statements = [
      lock,
      { text: "교착은 조건이 갖춰져야 생긴다.", sources: [lockA] },
      { text: "교착에는 조건이 있다.", sources: [lockB] },
      { text: "교착 조건은 5가지다.", sources: [lockA] },
      { text: "근거 없는 문장이다.", sources: [] },
    ];
    const result = verify({ topics: [{ title: "교착", statements }] }, []);
    expect(result?.topics[0]?.statements).toHaveLength(3);
  });

  it("AI가 빠뜨린 충돌을 원문으로 넣고, 합의된 것처럼 쓴 문장은 뺀다", () => {
    const merged = { text: "스레드는 힙을 쓴다.", sources: [heapA, heapB] };
    const result = verify({ topics: [{ title: "교착", statements: [lock, merged] }] });
    expect(result?.topics[0]?.statements.map(({ text }) => text)).toEqual([lock.text]);
    expect(result?.issues).toEqual([
      {
        title: "힙",
        positions: [
          { text: conflict.a.quote, sources: [conflict.a] },
          { text: conflict.b.quote, sources: [conflict.b] },
        ],
      },
    ]);
  });

  it("AI가 이미 쓴 충돌은 다시 넣지 않고, 한 사람뿐인 쟁점은 버린다", () => {
    const position = (text: string, source: typeof heapA) => ({ text, sources: [source] });
    const result = verify({
      issues: [
        { title: "힙 공유", positions: [position("공유한다.", heapA), position("따로다.", heapB)] },
        { title: "혼자", positions: [position("공유한다.", heapA), position("조건이다.", lockA)] },
      ],
    });
    expect(result?.issues.map(({ title }) => title)).toEqual(["힙 공유"]);
  });

  it("AI가 찾은 쟁점의 양쪽을 묶은 문장도 뺀다", () => {
    const merged = { text: "스레드는 힙을 쓴다.", sources: [heapA, heapB] };
    const issue = {
      title: "힙 공유",
      positions: [
        { text: "공유한다.", sources: [heapA] },
        { text: "따로 가진다.", sources: [heapB] },
      ],
    };
    const result = verify(
      { topics: [{ title: "교착", statements: [lock, merged] }], issues: [issue] },
      [],
    );
    expect(result?.topics[0]?.statements.map(({ text }) => text)).toEqual([lock.text]);
  });

  it("한 입장이 충돌하는 두 문장을 함께 근거로 들면 원문으로 바꾼다", () => {
    const result = verify({
      topics: [{ title: "교착", statements: [lock, { ...lock, text: "조건이 있다." }] }],
      issues: [
        {
          title: "힙 공유",
          positions: [
            { text: "힙을 쓴다.", sources: [heapA, heapB] },
            { text: "따로 가진다.", sources: [heapB] },
          ],
        },
      ],
    });
    expect(result?.issues.map(({ title }) => title)).toEqual(["힙"]);
  });

  it("숫자는 표기가 달라도 값이 같으면 인정한다", () => {
    const statements = ["네 가지다.", "4가지다.", "다섯 가지다."].map((text) => ({
      text,
      sources: [lockA],
    }));
    const result = verify({ topics: [{ title: "교착", statements }] }, []);
    expect(result?.topics[0]?.statements.map(({ text }) => text)).toEqual([
      "네 가지다.",
      "4가지다.",
    ]);
  });

  it("절반 이상이 틀리면 결과 전체를 쓰지 않는다", () => {
    const bad = { text: "지어낸 문장이다.", sources: [cite("P1-1", "없는 말")] };
    expect(verify({ topics: [{ title: "교착", statements: [lock, bad] }] })).toBeNull();
    expect(verify({}, [])).toBeNull();
  });
});

it("리포트의 충돌 가운데 지금 정리에 남아 있는 것만 번호로 알려준다", () => {
  const difference = { ...conflict, relation: "conflict" as const, note: "" };
  const report = {
    authors: [],
    concepts: [],
    questions: [],
    differences: [
      difference,
      { ...difference, a: { author: "user-a", quote: "고치기 전 문장" } },
      { ...difference, relation: "complementary" as const },
    ],
  };
  const conflicts = currentConflicts(report, sentences);
  expect(conflicts).toEqual([conflict]);
  const unclear = { ...report, differences: [{ ...difference, relation: "unclear" as const }] };
  expect(currentConflicts(unclear, sentences)).toEqual([conflict]);
  const prompt = buildCanonicalPrompt(sentences, conflicts);
  expect(prompt).toContain("<conflicts>\n[P1-1] / [P2-1]\n</conflicts>");
  expect(prompt).not.toContain("user-");
});
