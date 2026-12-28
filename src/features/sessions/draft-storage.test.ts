import { beforeEach, expect, it, vi } from "vitest";
import { readDraft, writeDraft } from "./draft-storage";

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
});

const base = { id: "s", author_id: "u1", body: "원래 글", updated_at: "2026-12-28T00:00:00Z" };

it("쓰던 글과 편집을 시작한 기준을 되살린다", () => {
  writeDraft("u1", "a", { body: "고친 글", base });
  expect(readDraft("u1", "a")).toEqual({ body: "고친 글", base });

  writeDraft("u1", "b", { body: "새 글", base: undefined });
  expect(readDraft("u1", "b")).toEqual({ body: "새 글", base: undefined });
});

it("다른 사용자나 다른 회차의 글은 보이지 않는다", () => {
  writeDraft("u1", "a", { body: "글", base: undefined });
  expect(readDraft("u2", "a")).toBeNull();
  expect(readDraft("u1", "b")).toBeNull();
});

it("지우거나 값이 깨지면 없는 것으로 본다", () => {
  writeDraft("u1", "a", { body: "글", base: undefined });
  writeDraft("u1", "a", null);
  expect(readDraft("u1", "a")).toBeNull();

  store.set("synctudy:draft:u1:a", "{깨진 값");
  expect(readDraft("u1", "a")).toBeNull();
});
