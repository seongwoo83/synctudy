import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { completeSignIn } from "@/features/auth/api";
import {
  endLinkFlow,
  getLinkFlow,
  type LinkResult,
  linkFailureStatus,
} from "@/features/auth/link-flow";
import { getPendingInvite } from "@/features/teams/invite-flow";
import { ButtonLink } from "@/shared/ui/button";
import { Loading } from "@/shared/ui/feedback";
import { Page } from "@/shared/ui/page";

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
        navigate(getPendingInvite() ? "/invite" : "/teams", { replace: true });
      } else {
        setFailed(true);
      }
    }

    // 기존 로그인 세션이 남아 있어도 제공자 화면에서 취소한 결과를
    // 성공으로 오해하지 않는다.
    if (searchParams.has("error")) finish(false);
    else
      completeSignIn().then(
        () => finish(true),
        () => finish(false),
      );
    return () => {
      active = false;
    };
  }, [navigate, searchParams]);

  if (!failed)
    return (
      <Page title="로그인하고 있어요">
        <Loading>잠시만 기다려 주세요.</Loading>
      </Page>
    );

  const cancelled = searchParams.get("error") === "access_denied";
  return (
    <Page title={cancelled ? "로그인을 취소했어요" : "로그인하지 못했어요"}>
      <p role="alert">
        {cancelled
          ? "계속하려면 다시 로그인해 주세요."
          : "로그인 정보를 확인하지 못했어요. 처음부터 다시 시도해 주세요."}
      </p>
      <div>
        <ButtonLink to="/login" replace variant="primary">
          다시 로그인하기
        </ButtonLink>
      </div>
    </Page>
  );
}
