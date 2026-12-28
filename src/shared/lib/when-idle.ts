/** 첫 화면을 그린 뒤 브라우저가 한가할 때 실행한다. (Safari에는 requestIdleCallback이 없다) */
export function whenIdle(callback: () => void): void {
  if ("requestIdleCallback" in window) window.requestIdleCallback(callback, { timeout: 3000 });
  else setTimeout(callback, 500);
}
