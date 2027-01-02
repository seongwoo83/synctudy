import { describe, expect, it } from "vitest";
import {
  applyEdits,
  type DocStatement,
  isSameEdits,
  isValidEdits,
  missingConclusionNotice,
  NO_EDITS,
  setConclusion,
  setRemoved,
  setText,
  trimEdits,
  withoutRemoved,
} from "./edits";
import { fileName, toMarkdown } from "./markdown";

const statement = (text: string, ...authors: string[]) => ({
  text,
  sources: authors.map((author) => ({ author, quote: `${author}의 원문` })),
});
const canonical = {
  topics: [
    {
      title: "메모리",
      statements: [statement("힙을 공유한다", "a", "b"), statement("use_state", "a")],
    },
  ],
  issues: [{ title: "스택", positions: [statement("하나다", "a"), statement("여럿이다", "c")] }],
  questions: [statement("왜 그런가?", "b")],
};
const first = applyEdits(canonical, NO_EDITS).topics[0]?.statements[0] as DocStatement;

describe("edits", () => {
  it("문장만 바꾸고 출처는 그대로 둔다", () => {
    const doc = applyEdits(canonical, setText(NO_EDITS, first, "힙을 함께 쓴다"));
    expect(doc.topics[0]?.statements[0]).toMatchObject({
      text: "힙을 함께 쓴다",
      original: "힙을 공유한다",
      sources: canonical.topics[0]?.statements[0]?.sources,
    });
  });

  it("사람이 쓴 기호는 그대로 두고, 원문을 옮긴 문장의 마크다운만 정리한다", () => {
    const texts = ["파이썬의 __init__", "> 0 이면 참", "2**3 은 8, 2**4 는 16"];
    for (const text of texts) {
      const doc = applyEdits(canonical, setText(NO_EDITS, first, text));
      expect(doc.topics[0]?.statements[0]?.text).toBe(text);
    }
    const quoted = { text: "**힙**을 쓴다", sources: [{ author: "a", quote: "**힙**을 쓴다" }] };
    const doc = applyEdits({ topics: [], issues: [], questions: [quoted] }, NO_EDITS);
    expect(doc.questions[0]).toMatchObject({ text: "힙을 쓴다", original: "힙을 쓴다" });
  });

  it("원래대로 되돌리면 고친 기록이 남지 않는다", () => {
    const edited = setRemoved(setText(NO_EDITS, first, "다른 말"), first.key, true);
    const restored = setRemoved(setText(edited, first, first.original), first.key, false);
    expect(isSameEdits(restored, NO_EDITS)).toBe(true);
    expect(isSameEdits(edited, NO_EDITS)).toBe(false);
  });

  it("뺀 문장과 빈 묶음은 보이지 않지만 결론이 있는 쟁점은 남는다", () => {
    let edits = NO_EDITS;
    for (const key of ["t0.0", "t0.1", "i0.0", "i0.1", "q0"]) edits = setRemoved(edits, key, true);
    expect(withoutRemoved(applyEdits(canonical, edits))).toEqual({
      topics: [],
      issues: [],
      questions: [],
    });
    edits = setConclusion(edits, "0", "스레드마다 하나다");
    expect(withoutRemoved(applyEdits(canonical, edits)).issues).toHaveLength(1);
  });

  it("결론이 빈 쟁점이 있을 때만 확정 전에 알린다", () => {
    const notice = (conclusion: string) =>
      missingConclusionNotice(applyEdits(canonical, setConclusion(NO_EDITS, "0", conclusion)));
    expect(notice("  ")).toContain("1개");
    expect(notice("여럿이다")).toBe("");
  });

  it("비었거나 긴 문장은 저장하지 못하지만 뺀 문장은 괜찮다", () => {
    const blank = setText(NO_EDITS, first, "  ");
    expect(isValidEdits(blank)).toBe(false);
    expect(isValidEdits(setRemoved(blank, first.key, true))).toBe(true);
    expect(isValidEdits(setText(NO_EDITS, first, "가".repeat(1001)))).toBe(false);
    expect(trimEdits(setConclusion(NO_EDITS, "0", "  ")).conclusions).toEqual({});
  });
});

it("마크다운으로 내보낸다", () => {
  const edits = setConclusion(setRemoved(NO_EDITS, "q0", true), "0", "스레드마다 하나다\n1. A & B");
  const names: Record<string, string> = { a: "민준", b: "서연", c: "지호" };
  const markdown = toMarkdown({
    title: "2회차 #스레드",
    status: "1판",
    doc: applyEdits(canonical, edits),
    nameOf: (author) => names[author] ?? "",
  });
  expect(markdown).toBe(`# 2회차 \\#스레드 팀 정본

> 1판

## 여러 사람이 쓴 내용

### 메모리

- 힙을 공유한다 [민준, 서연] (다른 설명도 있음)

## 한 사람만 쓴 내용

### 메모리

- use\\_state [민준] (다른 설명도 있음)

## 설명이 갈린 내용

### 스택

- 하나다 [민준]
- 여럿이다 [지호]

**팀의 결론**

> 스레드마다 하나다
>
> 1\\. A \\& B
`);
  expect(fileName("1/2회차: 메모리?")).toBe("1 2회차 메모리 팀 정본.md");
});
