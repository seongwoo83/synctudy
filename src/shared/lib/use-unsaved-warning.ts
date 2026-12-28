import { useEffect } from "react";
import { useBlocker } from "react-router";

/** 저장하지 않은 내용이 있을 때 화면을 떠나기 전에 확인한다. */
export function useUnsavedWarning(unsaved: boolean): void {
  // 앱 안에서의 이동과 뒤로 가기. 같은 화면 안의 이동(각주 링크 등)은 막지 않는다.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      unsaved && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm("작성 중인 내용이 저장되지 않았어요. 화면을 떠날까요?")) {
      blocker.proceed();
    } else {
      blocker.reset();
    }
  }, [blocker]);

  // 새로고침, 탭 닫기 (문구는 브라우저가 정한다)
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
}
