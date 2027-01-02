import { describe, expect, it } from "vitest";
import { resolveInviteToken, tokenFromHash } from "./invite-flow";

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

describe("resolveInviteToken", () => {
  it("로그인 후 돌아온 주소에는 저장한 초대를 이어 사용해요", () => {
    expect(resolveInviteToken("", token)).toBe(token);
  });

  it("새 링크가 잘못되어도 저장된 다른 팀의 초대를 사용하지 않아요", () => {
    expect(resolveInviteToken("#broken", token)).toBeNull();
  });

  it("새 링크가 있으면 저장된 초대보다 우선해요", () => {
    const newToken = "f".repeat(64);
    expect(resolveInviteToken(`#${newToken}`, token)).toBe(newToken);
  });
});
