import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { completeSignIn } from "@/features/auth/api";
import { PageShell } from "@/shared/ui/page-shell";

// 로그인 후 "/"로 보내면 이메일이 없는 사용자는 접근 제어가 온보딩으로 보낸다.
export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    completeSignIn().then(
      () => {
        if (active) navigate("/", { replace: true });
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [navigate]);

  if (!failed) return <PageShell title="로그인 처리 중…" />;

  const cancelled = searchParams.get("error") === "access_denied";
  return (
    <PageShell title={cancelled ? "로그인을 취소했어요" : "로그인하지 못했어요"}>
      <p role="alert" className="text-zinc-600 dark:text-zinc-400">
        {cancelled
          ? "계속하려면 다시 로그인해 주세요."
          : "로그인 정보를 확인하지 못했습니다. 처음부터 다시 시도해 주세요."}
      </p>
      <Link to="/login" replace className="text-sm underline">
        다시 로그인하기
      </Link>
    </PageShell>
  );
}
