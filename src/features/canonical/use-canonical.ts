import { useQuery } from "@tanstack/react-query";
import { canonicalQuery } from "@/features/reports/api";
import { useRun } from "@/features/reports/use-run";
import { confirm } from "@/shared/ui/confirm";

export function useCanonical(teamId: string, sessionId: string) {
  const canonical = useQuery(canonicalQuery(teamId, sessionId));
  const state = useRun(
    teamId,
    sessionId,
    "canonical",
    canonical.data === null ? null : canonical.data?.id,
  );

  async function requestStart() {
    const confirmed = await confirm({
      title: canonical.data ? "정본을 다시 만들까요?" : "팀 정본을 만들까요?",
      body: "팀원의 정리를 AI(Anthropic Claude)로 보내 문서 하나로 모아요. 이름은 보내지 않지만, 정리 안에 쓴 이름은 그대로 전달돼요. 리포트와 정본을 합쳐 팀마다 하루에 5번까지 만들 수 있어요.",
      confirmLabel: "만들기",
    });
    if (confirmed) state.start.mutate();
  }

  return { canonical, state, requestStart };
}
