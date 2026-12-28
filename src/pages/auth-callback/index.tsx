import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { completeSignIn } from "@/features/auth/api";
import {
  endLinkFlow,
  getLinkFlow,
  type LinkResult,
  linkFailureStatus,
} from "@/features/auth/link-flow";
import { getPendingInvite } from "@/features/teams/invite-flow";
import { PageShell } from "@/shared/ui/page-shell";

// 초대 링크로 들어왔다면 로그인 후 초대 화면으로 돌아간다.
// 이메일이 없는 사용자는 접근 제어가 온보딩으로 보낸다.
export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const linking = getLinkFlow();

    function finish(succeeded: boolean) {
      if (!active) return;
      if (linking) {
        endLinkFlow();
        const status = succeeded ? "linked" : linkFailureStatus(searchParams);
        const linkResult: LinkResult = { provider: linking, status };
        navigate("/settings/accounts", { replace: true, state: { linkResult } });
      } else if (succeeded) {
        navigate(getPendingInvite() ? "/invite" : "/", { replace: true });
      } else {
        setFailed(true);
      }
    }

    completeSignIn().then(
      () => finish(true),
      () => finish(false),
    );
    return () => {
      active = false;
    };
  }, [navigate, searchParams]);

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
