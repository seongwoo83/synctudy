import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { keyProblem, parseApiKey } from "./api-key.ts";

const key = `sk-ant-api03-${"a".repeat(40)}`;

describe("parseApiKey", () => {
  it.each([
    [`  ${key}\n`, key],
    ["sk-ant-", null],
    [`sb_secret_${"a".repeat(40)}`, null],
    [`${key} ${key}`, null],
    ["", null],
  ])("%j", (value, expected) => {
    expect(parseApiKey(value)).toBe(expected);
  });
});

describe("keyProblem", () => {
  const error = (status: number, message = "x") =>
    Anthropic.APIError.generate(status, { error: { message } }, message, new Headers());

  it("키, 잔액, 그 밖의 문제를 구분한다", () => {
    expect(keyProblem(error(401))).toBe("ai_key_invalid");
    expect(keyProblem(error(403))).toBe("ai_key_invalid");
    expect(keyProblem(error(402))).toBe("ai_credit");
    expect(keyProblem(error(400, "Your credit balance is too low"))).toBe("ai_credit");
    expect(keyProblem(error(400, "max_tokens: invalid"))).toBeNull();
    expect(keyProblem(error(529))).toBeNull();
    expect(keyProblem(new Error("credit balance"))).toBeNull();
  });
});
