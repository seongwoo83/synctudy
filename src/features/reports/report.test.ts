import { expect, it } from "vitest";
import { coverageOf, plainQuote, type Report, uniqueConcepts } from "./report";

const mention = (author: string, unsure = false) => ({ author, quote: "인용", unsure });
const report: Report = {
  authors: ["a", "b"],
  concepts: [
    { name: "둘 다", mentions: [mention("a"), mention("b", true)] },
    { name: "a만", mentions: [mention("a"), mention("a", true)] },
    { name: "a가 질문", mentions: [mention("a", true)] },
  ],
  differences: [],
  questions: [],
};

it("사람마다 다뤘는지, 모르겠다고 했는지, 언급이 없는지 구분한다", () => {
  const cells = report.concepts.map((concept) =>
    report.authors.map((author) => coverageOf(concept, author)),
  );
  expect(cells).toEqual([
    ["covered", "unsure"],
    ["covered", "missing"],
    ["unsure", "missing"],
  ]);
});

it("한 사람만 설명한 개념을 고른다", () => {
  expect(uniqueConcepts(report).map(({ name }) => name)).toEqual(["a만"]);
});

it("인용문의 마크다운 기호만 빼고 코드의 기호는 남긴다", () => {
  expect(plainQuote("## 스위칭")).toBe("스위칭");
  expect(plainQuote("- [x] 스레드는 **힙**을 `공유`한다.")).toBe("스레드는 힙을 공유한다.");
  expect(plainQuote("1. 첫째")).toBe("첫째");
  expect(plainQuote("a * b * c, my_var_name")).toBe("a * b * c, my_var_name");
  expect(plainQuote("-1은 음수다")).toBe("-1은 음수다");
});
