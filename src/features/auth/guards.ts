import type { User } from "@supabase/supabase-js";
import { redirect } from "react-router";
import { getSupabase } from "@/shared/api/supabase";

/**
 * 화면 이동을 위한 확인이다. 데이터 보호는 RLS가 담당한다.
 */
async function getCurrentUser(): Promise<User | null> {
  const { data, error } = await getSupabase().auth.getSession();
  if (error) throw error;
  return data.session?.user ?? null;
}

export function hasVerifiedEmail(user: Pick<User, "email" | "email_confirmed_at">): boolean {
  return Boolean(user.email && user.email_confirmed_at);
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
  if (hasVerifiedEmail(user)) return redirect("/");
  return null;
}

/** 로그인하지 않은 사용자만 */
export async function guestLoader() {
  return (await getCurrentUser()) ? redirect("/") : null;
}
