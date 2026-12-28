import type { Session } from "@supabase/auth-js";
import { create } from "zustand";
import { getAuth } from "@/shared/api/supabase";

/** undefined: 확인 중, null: 로그아웃 상태 */
type SessionState = { session: Session | null | undefined };

const useSessionStore = create<SessionState>(() => ({ session: undefined }));

export const setSession = (session: Session | null) => useSessionStore.setState({ session });

/** 화면마다 다시 확인하지 않도록 한곳에서 구독하고 함께 쓴다. */
export const useSession = () => useSessionStore((state) => state.session);

/** RootLayout에서 한 번만 호출한다. */
export function watchSession(onSignedOut: () => void): () => void {
  const { data } = getAuth().onAuthStateChange((event, session) => {
    setSession(session);
    if (event === "SIGNED_OUT") onSignedOut();
  });
  return () => data.subscription.unsubscribe();
}
