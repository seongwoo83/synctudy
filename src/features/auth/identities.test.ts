import { describe, expect, it } from "vitest";
import { emailAfterUnlink } from "./identities";
import { linkFailureStatus } from "./link-flow";

const identity = (identity_id: string, email?: string, email_verified = true) => ({
  identity_id,
  identity_data: { email, email_verified },
});
const google = identity("google", "g@example.com");
const kakao = identity("kakao", "k@example.com");

describe("emailAfterUnlink", () => {
  it("마지막 로그인 수단은 해제할 수 없다", () => {
    expect(emailAfterUnlink([google], google, "g@example.com")).toBeNull();
  });

  it("남은 수단의 이메일이 대표 이메일이 된다", () => {
    expect(emailAfterUnlink([google, kakao], google, "g@example.com")).toBe("k@example.com");
  });

  it("대표 이메일을 쓰는 수단이 남으면 그대로 유지한다", () => {
    expect(emailAfterUnlink([google, kakao], kakao, "g@example.com")).toBe("g@example.com");
  });

  it.each([
    ["없으면", identity("kakao")],
    ["인증되지 않았으면", identity("kakao", "k@example.com", false)],
  ])("남은 수단의 이메일이 %s 해제할 수 없다", (_label, rest) => {
    expect(emailAfterUnlink([google, rest], google, "g@example.com")).toBeNull();
  });
});

describe("linkFailureStatus", () => {
  it.each([
    ["error=server_error&error_code=identity_already_exists", "taken"],
    ["error=access_denied", "cancelled"],
    ["error=server_error&error_code=unexpected_failure", "failed"],
    ["", "failed"],
  ])("%s → %s", (query, expected) => {
    expect(linkFailureStatus(new URLSearchParams(query))).toBe(expected);
  });
});
