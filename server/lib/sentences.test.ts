import { expect, it } from "vitest";
import { numberSentences, splitSentences } from "./sentences.ts";

it("줄과 마침표를 기준으로 나누고 글자가 없는 줄은 뺀다", () => {
  expect(
    splitSentences("# 제목\n첫 문장이다. 둘째 문장이다!\n\n---\n|a|b|\n|---|---|\n- 항목"),
  ).toEqual(["# 제목", "첫 문장이다.", "둘째 문장이다!", "|a|b|", "- 항목"]);
});

it("소수점과 파일 이름은 나누지 않는다", () => {
  expect(splitSentences("버전 3.5의 index.ts를 본다.")).toEqual(["버전 3.5의 index.ts를 본다."]);
});

it("코드 블록은 한 덩어리로 둔다", () => {
  expect(splitSentences("설명\n```ts\nconst a = 1;\nrun(a);\n```\n끝")).toEqual([
    "설명",
    "const a = 1;\nrun(a);",
    "끝",
  ]);
  expect(splitSentences("```\n닫지 않은 코드")).toEqual(["닫지 않은 코드"]);
});

it("작성자 이름 대신 순서로 번호를 붙인다", () => {
  const sentences = numberSentences([
    { author: "user-a", body: "하나. 둘." },
    { author: "user-b", body: "셋." },
  ]);
  expect(sentences.map(({ id }) => id)).toEqual(["P1-1", "P1-2", "P2-1"]);
  expect(sentences[2]?.author).toBe("user-b");
});
