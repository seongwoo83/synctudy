import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { confirm } from "@/shared/ui/confirm";
import { aiAccessQuery } from "./api";

/** 만들기 전에 누구의 키로 만드는지 알린다. 만들 수 없으면 키를 등록하도록 안내한다. */
export function useAiCheck(teamId: string) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  // 미리 받아 두면 만들기를 눌렀을 때 확인창이 바로 뜬다.
  useQuery(aiAccessQuery(teamId));

  /** @returns 확인창에 덧붙일 문장. 만들 수 없으면 null */
  return async function checkAi(): Promise<string | null> {
    const access = await queryClient.fetchQuery(aiAccessQuery(teamId)).catch(() => null);
    // 확인하지 못했으면 막지 않는다. 만들 수 있는지는 서버가 다시 확인한다.
    if (!access) return "";
    if (access.keyHint) return " 팀에 등록한 API 키로 만들어요.";
    if (access.freeLeft > 0) return ` 무료로 만들 수 있는 횟수가 ${access.freeLeft}번 남았어요.`;

    const accepted = await confirm({
      title: "API 키가 필요해요",
      body: "무료로 만들 수 있는 횟수를 모두 썼어요. 팀 화면에서 Anthropic API 키를 등록하면 계속 만들 수 있어요.",
      confirmLabel: "등록하러 가기",
    });
    if (accepted) navigate(`/teams/${teamId}#ai-key`);
    return null;
  };
}
