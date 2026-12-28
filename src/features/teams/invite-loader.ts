import { memberLoader } from "@/features/auth/guards";
import { savePendingInvite, tokenFromHash } from "./invite-flow";

/** 로그인 화면으로 보내기 전에 초대 토큰을 보관한다. */
export function inviteLoader() {
  // loader의 request.url에는 # 뒤가 없어 주소창에서 읽는다.
  const token = tokenFromHash(window.location.hash);
  if (token) savePendingInvite(token);
  return memberLoader();
}
