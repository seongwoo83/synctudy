import { describe, expect, it } from "vitest";
import { type Analysis, buildPrompt, verifyAnalysis } from "./analysis.ts";
import { numberSentences } from "./sentences.ts";

const authors = ["user-a", "user-b"];
const sentences = numberSentences([
  { author: "user-a", body: "스레드는 **힙**을 공유한다.\n스택은 잘 모르겠다." },
  { author: "user-b", body: "스레드는 메모리를 공유하지 않는다." },
]);

const mention = (sentence_id: string, quote: string, unsure = false) => ({
  sentence_id,
  quote,
  unsure,
});
const verify = (analysis: Partial<Analysis>) =>
  verifyAnalysis({ concepts: [], differences: [], questions: [], ...analysis }, sentences, authors);

describe("verifyAnalysis", () => {
  it("원문에 있는 인용에 작성자를 붙인다", () => {
    const report = verify({
      concepts: [{ name: "공유", mentions: [mention("P1-1", "스레드는 힙을 공유한다.")] }],
    });
    expect(report?.concepts[0]?.mentions).toEqual([
      { author: "user-a", quote: "스레드는 **힙**을 공유한다.", unsure: false },
    ]);
  });

  it("지어낸 인용, 다른 번호의 인용, 없는 번호는 버린다", () => {
    const report = verify({
      concepts: [
        {
          name: "공유",
          mentions: [
            mention("P1-1", "힙을 공유한다"),
            mention("P2-1", "메모리를 공유하지 않는다"),
            mention("[P1-2]", "스택은 잘 모르겠다", true),
            mention("P2-1", "힙을 공유한다"),
            mention("P9-1", "힙을 공유한다"),
          ],
        },
      ],
    });
    expect(report?.concepts[0]?.mentions.map(({ author }) => author)).toEqual([
      "user-a",
      "user-b",
      "user-a",
    ]);
  });

  it("일부만 인용해도 원문 문장 전체를 넣는다", () => {
    const report = verify({
      concepts: [{ name: "공유", mentions: [mention("P2-1", "메모리를 공유")] }],
    });
    expect(report?.concepts[0]?.mentions[0]?.quote).toBe("스레드는 메모리를 공유하지 않는다.");
  });

  it("나뉜 개념과 반복된 인용, 질문을 합친다", () => {
    const first = mention("P1-1", "힙을 공유한다");
    const report = verify({
      concepts: [
        { name: "공유", mentions: [first, mention("P1-1", "공유한다")] },
        { name: "공유 ", mentions: [first, mention("P2-1", "공유하지 않는다")] },
      ],
      questions: ["왜?", "왜?"],
    });
    expect(report?.concepts).toHaveLength(1);
    expect(report?.concepts[0]?.mentions).toHaveLength(2);
    expect(report?.questions).toEqual(["왜?"]);
  });

  it("양쪽 인용이 모두 확인된 차이만 남긴다", () => {
    const concepts = [{ name: "공유", mentions: [mention("P1-1", "힙을 공유한다")] }];
    const good = { sentence_id: "P1-1", quote: "힙을 공유한다" };
    const other = { sentence_id: "P2-1", quote: "공유하지 않는다" };
    const base = { concept: "공유", relation: "conflict" as const, note: "공유 여부가 다르다" };
    const report = verify({
      concepts,
      differences: [
        { ...base, a: good, b: other },
        { ...base, a: good, b: { sentence_id: "P2-1", quote: "없는 말" } },
        { ...base, a: good, b: { sentence_id: "P1-2", quote: "잘 모르겠다" } },
      ],
    });
    expect(report?.differences).toHaveLength(1);
    expect(report?.differences[0]?.b.author).toBe("user-b");
  });

  it("인용 대부분이 틀리면 결과 전체를 쓰지 않는다", () => {
    const bad = mention("P1-1", "지어낸 말");
    expect(verify({ concepts: [] })).toBeNull();
    expect(verify({ concepts: [{ name: "x", mentions: [bad] }] })).toBeNull();
    expect(
      verify({ concepts: [{ name: "x", mentions: [mention("P1-1", "힙을"), bad, bad] }] }),
    ).toBeNull();
  });
});

it("프롬프트에 사용자 id가 들어가지 않는다", () => {
  const prompt = buildPrompt(sentences);
  expect(prompt).toContain("[P2-1] 스레드는 메모리를 공유하지 않는다.");
  expect(prompt).not.toContain("user-");
});
