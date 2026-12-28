import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { getSupabase } from "@/shared/api/supabase";

/** undefined: 확인 중, null: 로그아웃 상태 */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null>();

  useEffect(() => {
    // 구독 직후 INITIAL_SESSION 이벤트로 현재 세션이 전달된다.
    const { data } = getSupabase().auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  return session;
}
