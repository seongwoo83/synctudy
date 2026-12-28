import { ButtonLink } from "@/shared/ui/button";
import { hasVerifiedEmail } from "./guards";
import { useSession } from "./use-session";

/** 로그인 상태에 맞는 첫 화면으로 보내는 버튼 */
export function StartLink() {
  const session = useSession();
  // 로그인 상태를 확인하는 동안 눌러도 /login이 알맞은 화면으로 보낸다.
  let [to, label] = ["/login", "시작하기"];
  if (session) {
    [to, label] = hasVerifiedEmail(session.user)
      ? ["/teams", "내 팀으로 가기"]
      : ["/onboarding", "이메일 확인하고 시작하기"];
  }
  return (
    <ButtonLink to={to} variant="primary">
      {label}
    </ButtonLink>
  );
}
