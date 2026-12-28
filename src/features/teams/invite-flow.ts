/**
 * 초대 링크를 연 사람이 로그인하고 돌아와도 이어갈 수 있게 토큰을 이 탭에만 보관한다.
 */
const STORAGE_KEY = "synctudy:invite";

export function tokenFromHash(hash: string): string | null {
  const token = hash.replace(/^#/, "");
  return /^[0-9a-f]{64}$/.test(token) ? token : null;
}

export function savePendingInvite(token: string): void {
  sessionStorage.setItem(STORAGE_KEY, token);
}

export function getPendingInvite(): string | null {
  return sessionStorage.getItem(STORAGE_KEY);
}

export function clearPendingInvite(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}
