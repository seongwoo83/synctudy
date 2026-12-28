import { useEffect, useState } from "react";
import { type LoginProvider, signInWithProvider } from "./api";

export function useSignIn() {
  const [pending, setPending] = useState<LoginProvider | null>(null);
  const [failed, setFailed] = useState(false);

  // 로그인 화면에서 뒤로 가기로 돌아오면(bfcache) 버튼을 다시 누를 수 있게 한다.
  useEffect(() => {
    const reset = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(null);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  async function signIn(provider: LoginProvider) {
    setPending(provider);
    setFailed(false);
    try {
      await signInWithProvider(provider);
    } catch {
      setPending(null);
      setFailed(true);
    }
  }

  return { pending, failed, signIn };
}
