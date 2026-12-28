import { expect, it } from "vitest";
import { sampleNotes, sampleReport } from "./sample";

it("예시 리포트의 인용은 모두 예시 정리에 있는 문장이다", () => {
  const { concepts, differences } = sampleReport;
  const quotes = [
    ...concepts.flatMap(({ mentions }) => mentions),
    ...differences.flatMap(({ a, b }) => [a, b]),
  ];
  for (const { author, quote } of quotes) {
    expect(sampleNotes.find((note) => note.author === author)?.lines).toContain(quote);
  }
});
