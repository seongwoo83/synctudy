import Anthropic from "@anthropic-ai/sdk";

/** 복사할 때 섞이기 쉬운 공백만 정리한다. Anthropic API 키 모양이 아니면 null */
export function parseApiKey(value: string): string | null {
  const key = value.trim();
  return /^sk-ant-[\w-]{20,400}$/.test(key) ? key : null;
}

/** 키 때문에 생긴 오류의 종류. 키와 관계없으면 null */
export function keyProblem(error: unknown): "ai_key_invalid" | "ai_credit" | null {
  if (!(error instanceof Anthropic.APIError)) return null;
  if (error.status === 401 || error.status === 403) return "ai_key_invalid";
  if (error.status === 402) return "ai_credit";
  // 잔액이 없거나 직접 정한 지출 한도에 닿으면 400으로 오기도 해서 문구로 구분한다.
  if (error.status === 400 && /credit balance|usage limit|spend limit/i.test(error.message)) {
    return "ai_credit";
  }
  return null;
}
