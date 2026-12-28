import { getSupabase } from "@/shared/api/supabase";
import { endLinkFlow } from "./link-flow";

export type LoginProvider = "google" | "kakao";

/** 성공하면 브라우저가 로그인 제공자 화면으로 이동한다. */
export async function signInWithProvider(provider: LoginProvider): Promise<void> {
  // 중단된 계정 연결 기록이 남아 있으면 로그인을 연결로 오인하므로 지운다.
  endLinkFlow();
  const { error } = await getSupabase().auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${window.location.origin}/auth/callback` },
  });
  if (error) throw error;
}

/**
 * 콜백 URL의 로그인 결과를 확인한다.
 * code 교환은 supabase-js가 초기화 중에 한 번 수행하므로(detectSessionInUrl)
 * exchangeCodeForSession을 따로 호출하지 않는다. code는 한 번만 쓸 수 있다.
 */
export async function completeSignIn(): Promise<void> {
  const { auth } = getSupabase();
  const { error: callbackError } = await auth.initialize();
  if (callbackError) throw callbackError;

  const { data, error } = await auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error("로그인 세션이 없습니다.");
}

/** 현재 브라우저에서만 로그아웃한다. */
export async function signOut(): Promise<void> {
  const { error } = await getSupabase().auth.signOut({ scope: "local" });
  if (error) throw error;
}
