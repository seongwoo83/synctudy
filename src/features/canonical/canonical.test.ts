import { expect, it } from "vitest";
import { isDisputed, splitTopics } from "./canonical";

const statement = (text: string, ...authors: string[]) => ({
  text,
  sources: authors.map((author, index) => ({ author, quote: `원문 ${index}` })),
});

it("출처에 있는 사람 수로 공통 내용과 한 사람만 쓴 내용을 나눈다", () => {
  const { shared, single } = splitTopics({
    topics: [
      { title: "메모리", statements: [statement("둘", "a", "b"), statement("혼자", "a", "a")] },
      { title: "교착", statements: [statement("혼자 2", "b")] },
    ],
    issues: [],
    questions: [],
  });
  expect(shared).toEqual([{ title: "메모리", statements: [statement("둘", "a", "b")] }]);
  expect(single.map(({ title }) => title)).toEqual(["메모리", "교착"]);
});

it("설명이 갈리는 내용과 근거가 같은 문장을 찾는다", () => {
  const canonical = {
    topics: [],
    issues: [{ title: "힙", positions: [statement("공유", "a"), statement("따로", "b")] }],
    questions: [],
  };
  expect(isDisputed(canonical, statement("함께 쓴다", "a", "c"))).toBe(true);
  expect(isDisputed(canonical, statement("다른 이야기", "c"))).toBe(false);
});
