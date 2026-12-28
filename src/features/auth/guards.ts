import type { User } from "@supabase/auth-js";
import { redirect } from "react-router";
import { getAuth } from "@/shared/api/supabase";
import { setSession } from "./use-session";

/**
 * 화면 이동을 위한 확인이다. 데이터 보호는 RLS가 담당한다.
 */
async function getCurrentUser(): Promise<User | null> {
  const { data, error } = await getAuth().getSession();
  if (error) throw error;
  // 화면이 처음 그려질 때부터 세션을 알 수 있게 한다.
  setSession(data.session);
  return data.session?.user ?? null;
}

export function hasVerifiedEmail(user: Pick<User, "email" | "email_confirmed_at">): boolean {
  return Boolean(user.email && user.email_confirmed_at);
}

/** 누구나. 로그인 상태는 버튼을 고르는 데만 쓰므로 확인하지 못해도 화면을 보여준다. */
export async function publicLoader() {
  await getCurrentUser().catch(() => null);
  return null;
}

/** 로그인하고 인증된 이메일이 있는 사용자만 */
export async function memberLoader() {
  const user = await getCurrentUser();
  if (!user) return redirect("/login");
  if (!hasVerifiedEmail(user)) return redirect("/onboarding");
  return null;
}

/** 로그인했지만 인증된 이메일이 없는 사용자만 */
export async function onboardingLoader() {
  const user = await getCurrentUser();
  if (!user) return redirect("/login");
  if (hasVerifiedEmail(user)) return redirect("/teams");
  return null;
}

/** 로그인하지 않은 사용자만 */
export async function guestLoader() {
  return (await getCurrentUser()) ? redirect("/teams") : null;
}
