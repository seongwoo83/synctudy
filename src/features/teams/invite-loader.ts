import { memberLoader } from "@/features/auth/guards";
import { clearPendingInvite, savePendingInvite, tokenFromHash } from "./invite-flow";

/** 로그인 화면으로 보내기 전에 초대 토큰을 보관한다. */
export function inviteLoader() {
  // loader의 request.url에는 # 뒤가 없어 주소창에서 읽는다.
  const { hash } = window.location;
  const token = tokenFromHash(hash);
  if (token) savePendingInvite(token);
  // 잘못된 링크를 열고 로그인했을 때 예전에 받은 다른 팀의 초대로 이어지지 않게 한다.
  else if (hash) clearPendingInvite();
  return memberLoader();
}
