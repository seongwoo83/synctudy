import { z } from "zod/mini";
import { type SavedCanonical, savedCanonicalSchema } from "@/features/reports/api";
import { type Edits, editsSchema } from "./edits";

const storedSchema = z.object({
  run: savedCanonicalSchema,
  base: z.nullable(z.string()),
  edits: editsSchema,
});

/**
 * 고치는 중인 내용. base는 고치기 시작할 때 본 마지막 판의 updated_at.
 * 고치는 동안 새 정본이 만들어져도 이어서 고칠 수 있도록 바탕이 된 정본(run)도 함께 둔다.
 */
export type Editing = { run: SavedCanonical; base: string | null; edits: Edits };

/** 로그인이 풀리거나 새로고침해도 잃지 않도록 이 탭에만 보관한다. */
const storageKey = (userId: string, sessionId: string) =>
  `synctudy:canonical:${userId}:${sessionId}`;

export function readEditing(userId: string, sessionId: string): Editing | null {
  try {
    const value = sessionStorage.getItem(storageKey(userId, sessionId));
    return storedSchema.parse(JSON.parse(value ?? ""));
  } catch {
    return null;
  }
}

/** null이면 지운다. */
export function writeEditing(userId: string, sessionId: string, editing: Editing | null): void {
  try {
    const key = storageKey(userId, sessionId);
    if (editing) sessionStorage.setItem(key, JSON.stringify(editing));
    else sessionStorage.removeItem(key);
  } catch {
    // 저장 공간을 쓸 수 없으면 화면에 있는 내용만 유지한다.
  }
}
