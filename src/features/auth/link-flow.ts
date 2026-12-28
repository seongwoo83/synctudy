import type { LoginProvider } from "./api";

/**
 * 로그인과 계정 연결은 같은 콜백 주소를 쓴다.
 * 제공자 화면으로 떠나기 전에 연결 중임을 기록해 돌아왔을 때 구분한다.
 */
const STORAGE_KEY = "synctudy:linking";

export type LinkResult = {
  provider: LoginProvider;
  status: "linked" | "cancelled" | "taken" | "failed";
};

export function startLinkFlow(provider: LoginProvider): void {
  sessionStorage.setItem(STORAGE_KEY, provider);
}

export function getLinkFlow(): LoginProvider | null {
  const value = sessionStorage.getItem(STORAGE_KEY);
  return value === "google" || value === "kakao" ? value : null;
}

export function endLinkFlow(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}

export function linkFailureStatus(params: URLSearchParams): LinkResult["status"] {
  if (params.get("error_code") === "identity_already_exists") return "taken";
  if (params.get("error") === "access_denied") return "cancelled";
  return "failed";
}
