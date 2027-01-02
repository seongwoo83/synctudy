const RELOADED_AT = "synctudy:reloaded-at";

/** 브라우저마다 문구가 다르다. (Chrome, Firefox, Safari, Vite가 CSS를 못 받았을 때 순) */
const MISSING_CODE =
  /dynamically imported module|error loading dynamically|importing a module script failed|unable to preload css/i;

/**
 * 새 버전이 배포되면 열어 둔 탭은 사라진 파일을 찾다가 화면을 열지 못한다. 새로고침하면 해결된다.
 * 다른 이유로 실패한 경우 새로고침이 반복되지 않게 1분에 한 번만 한다.
 */
export function shouldReload(error: unknown, lastReload: number, now: number): boolean {
  return error instanceof Error && MISSING_CODE.test(error.message) && now - lastReload > 60_000;
}

export function reloadForNewVersion(error: unknown): void {
  try {
    const now = Date.now();
    if (!navigator.onLine) return;
    if (!shouldReload(error, Number(sessionStorage.getItem(RELOADED_AT)), now)) return;
    sessionStorage.setItem(RELOADED_AT, String(now));
    window.location.reload();
  } catch {
    // 새로고침했는지 기억할 수 없으면 사용자가 직접 누르게 둔다.
  }
}
