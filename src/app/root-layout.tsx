import { useEffect } from "react";
import { Outlet, useRevalidator } from "react-router";
import { getSupabase } from "@/shared/api/supabase";
import { PageShell } from "@/shared/ui/page-shell";

export function RootLayout() {
  const { revalidate } = useRevalidator();

  // 로그아웃하거나 세션이 만료되면(다른 탭 포함) 접근 권한을 다시 확인한다.
  useEffect(() => {
    const { data } = getSupabase().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") void revalidate();
    });
    return () => data.subscription.unsubscribe();
  }, [revalidate]);

  return <Outlet />;
}

export function RootFallback() {
  return <PageShell title="불러오는 중…" />;
}

export function RootError() {
  return (
    <PageShell title="문제가 생겼어요">
      <p role="alert" className="text-zinc-600 dark:text-zinc-400">
        화면을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="cursor-pointer self-start text-sm underline"
      >
        새로고침
      </button>
    </PageShell>
  );
}
