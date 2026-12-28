import { beforeEach, describe, expect, it, vi } from "vitest";
import { guestLoader, memberLoader, onboardingLoader, publicLoader } from "./guards";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@/shared/api/supabase", () => ({ getAuth: () => ({ getSession }) }));

const member = { email: "a@example.com", email_confirmed_at: "2026-01-01T00:00:00Z" };
const users = {
  guest: null,
  member,
  noEmail: { email: "", email_confirmed_at: member.email_confirmed_at },
  unconfirmed: { email: member.email },
};

const loaders = { memberLoader, onboardingLoader, guestLoader };

describe("접근 제어", () => {
  beforeEach(() => getSession.mockReset());

  it.each([
    ["memberLoader", "guest", "/login"],
    ["memberLoader", "noEmail", "/onboarding"],
    ["memberLoader", "unconfirmed", "/onboarding"],
    ["memberLoader", "member", null],
    ["onboardingLoader", "guest", "/login"],
    ["onboardingLoader", "noEmail", null],
    ["onboardingLoader", "member", "/teams"],
    ["guestLoader", "guest", null],
    ["guestLoader", "member", "/teams"],
    ["guestLoader", "noEmail", "/teams"],
  ] as const)("%s: %s → %s", async (loader, user, expected) => {
    const session = users[user] && { user: users[user] };
    getSession.mockResolvedValue({ data: { session }, error: null });

    const result = await loaders[loader]();

    expect(result?.headers.get("Location") ?? null).toBe(expected);
  });

  it("세션 확인에 실패하면 로그아웃으로 취급하지 않고 오류를 던진다", async () => {
    getSession.mockResolvedValue({ data: { session: null }, error: new Error("network") });
    await expect(memberLoader()).rejects.toThrow("network");
    await expect(publicLoader()).resolves.toBeNull();
  });
});
