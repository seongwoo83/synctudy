import { useEffect, useEffectEvent, useRef } from "react";
import { useBlocker } from "react-router";
import { confirm } from "@/shared/ui/confirm";

/**
 * 저장하지 않은 내용이 있을 때 화면을 떠나기 전에 확인한다.
 * @param onLeave 저장하지 않고 떠나기로 했을 때
 */
export function useUnsavedWarning(unsaved: boolean, onLeave: () => void): void {
  const asking = useRef(false);
  const handleLeave = useEffectEvent(onLeave);
  // 앱 안에서의 이동과 뒤로 가기. 같은 화면 안의 이동(각주 링크 등)은 막지 않는다.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      unsaved && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    // 답한 뒤에도 이동이 끝날 때까지 blocked로 남아 있으므로, 풀릴 때까지 다시 묻지 않는다.
    if (blocker.state !== "blocked") {
      asking.current = false;
      return;
    }
    if (asking.current) return;
    asking.current = true;
    void confirm({
      title: "저장하지 않고 나갈까요?",
      body: "작성 중인 내용이 사라져요.",
      confirmLabel: "나가기",
      cancelLabel: "계속 작성",
    }).then((leave) => {
      if (leave) {
        handleLeave();
        blocker.proceed();
      } else {
        blocker.reset();
      }
    });
  }, [blocker]);

  // 새로고침, 탭 닫기 (문구는 브라우저가 정한다)
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
}
