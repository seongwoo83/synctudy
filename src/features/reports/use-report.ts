import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAiCheck } from "@/features/ai-key/use-ai-check";
import { submissionsQuery } from "@/features/sessions/api";
import { membersQuery } from "@/features/teams/api";
import { confirm } from "@/shared/ui/confirm";
import { reportQuery } from "./api";
import { useRun } from "./use-run";

export function useReport(teamId: string, sessionId: string) {
  const queryClient = useQueryClient();
  const checkAi = useAiCheck(teamId);
  const report = useQuery(reportQuery(teamId, sessionId));
  const state = useRun(teamId, sessionId, "report", report.data === null ? null : report.data?.id);

  /** 하루에 만들 수 있는 횟수가 정해져 있으므로, 아직 내지 않은 사람이 있으면 먼저 알린다. */
  function waitingNotice(): string {
    const members = queryClient.getQueryData(membersQuery(teamId).queryKey);
    const submissions = queryClient.getQueryData(submissionsQuery(teamId, sessionId).queryKey);
    if (!members || !submissions) return "";
    const done = new Set(submissions.map(({ author_id }) => author_id));
    const waiting = members.filter(({ user_id }) => !done.has(user_id));
    if (waiting.length === 0) return "";
    const names = waiting.map(({ profiles }) => profiles.display_name ?? "이름 없음").join(", ");
    return `아직 정리를 내지 않은 사람이 있어요: ${names}. `;
  }

  async function requestStart() {
    const aiNotice = await checkAi();
    if (aiNotice === null) return;
    const confirmed = await confirm({
      title: report.data ? "리포트를 다시 만들까요?" : "비교 리포트를 만들까요?",
      body: `${waitingNotice()}팀원의 정리를 AI(Anthropic Claude)로 보내 비교해요. 이름은 보내지 않지만, 정리 안에 쓴 이름은 그대로 전달돼요.${aiNotice}`,
      confirmLabel: "만들기",
    });
    if (confirmed) state.start.mutate();
  }

  return { report, state, requestStart };
}
