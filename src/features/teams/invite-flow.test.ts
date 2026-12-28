import { describe, expect, it } from "vitest";
import { tokenFromHash } from "./invite-flow";

const token = "0123456789abcdef".repeat(4);

describe("tokenFromHash", () => {
  it.each([
    ["초대 토큰", `#${token}`, token],
    ["빈 값", "", null],
    ["짧은 값", "#abc", null],
    ["로그인 응답", "#access_token=x&token_type=bearer", null],
  ])("%s", (_label, hash, expected) => {
    expect(tokenFromHash(hash)).toBe(expected);
  });
});
