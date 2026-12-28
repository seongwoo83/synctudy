import { z } from "zod/mini";
import type { Submission } from "./api";

/** base: 편집을 시작할 때 저장되어 있던 정리. 처음 쓰는 글이면 undefined */
export type Draft = { body: string; base: Submission | undefined };

const draftSchema = z.object({
  body: z.string(),
  base: z.optional(
    z.object({ id: z.string(), author_id: z.string(), body: z.string(), updated_at: z.string() }),
  ),
});

/**
 * 로그인이 풀리거나 새로고침해도 쓰던 글을 잃지 않도록 이 탭에만 보관한다.
 * 다른 계정으로 로그인하면 보이지 않도록 사용자별로 나눈다.
 */
const storageKey = (userId: string, sessionId: string) => `synctudy:draft:${userId}:${sessionId}`;

export function readDraft(userId: string, sessionId: string): Draft | null {
  try {
    const value = sessionStorage.getItem(storageKey(userId, sessionId));
    const { body, base } = draftSchema.parse(JSON.parse(value ?? ""));
    return { body, base };
  } catch {
    return null;
  }
}

/** null이면 지운다. */
export function writeDraft(userId: string, sessionId: string, draft: Draft | null): void {
  try {
    const key = storageKey(userId, sessionId);
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
  } catch {
    // 저장 공간을 쓸 수 없으면 화면에 있는 내용만 유지한다.
  }
}
