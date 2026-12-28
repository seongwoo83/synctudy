import { describe, expect, it } from "vitest";
import { bodyLength, canSubmit, MAX_BODY_LENGTH } from "./submission-body";

describe("정리 본문", () => {
  it("이모지를 한 글자로 센다", () => {
    expect(bodyLength("가😀")).toBe(2);
  });

  it.each([
    ["빈 값", "", false],
    ["공백만", " \n\t ", false],
    ["최대 길이", "😀".repeat(MAX_BODY_LENGTH), true],
    ["최대 길이 초과", "가".repeat(MAX_BODY_LENGTH + 1), false],
  ])("%s", (_label, body, expected) => {
    expect(canSubmit(body)).toBe(expected);
  });
});
