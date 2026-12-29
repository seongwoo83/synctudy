import { useQuery } from "@tanstack/react-query";
import { confirm } from "@/shared/ui/confirm";
import { reportQuery } from "./api";
import { useRun } from "./use-run";

export function useReport(teamId: string, sessionId: string) {
  const report = useQuery(reportQuery(teamId, sessionId));
  const state = useRun(teamId, sessionId, "report", report.data === null ? null : report.data?.id);

  async function requestStart() {
    const confirmed = await confirm({
      title: report.data ? "리포트를 다시 만들까요?" : "비교 리포트를 만들까요?",
      body: "팀원의 정리를 AI(Anthropic Claude)로 보내 비교해요. 이름은 보내지 않지만, 정리 안에 쓴 이름은 그대로 전달돼요. 리포트와 정본을 합쳐 팀마다 하루에 5번까지 만들 수 있어요.",
      confirmLabel: "만들기",
    });
    if (confirmed) state.start.mutate();
  }

  return { report, state, requestStart };
}
