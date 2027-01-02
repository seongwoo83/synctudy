import { queryOptions } from "@tanstack/react-query";
import { z } from "zod/mini";
import { postJson } from "@/shared/api/server";
import { getDb } from "@/shared/api/supabase";

const accessSchema = z.object({ key_hint: z.nullable(z.string()), free_left: z.number() });

/** keyHint는 등록한 키의 끝 4자리(없으면 null), freeLeft는 내 계정에 남은 무료 횟수 */
export type AiAccess = { keyHint: string | null; freeLeft: number };

/** 운영자가 아니면 null */
async function getAiAccess(teamId: string): Promise<AiAccess | null> {
  const { data, error } = await getDb().rpc("ai_access", { p_workspace_id: teamId }).maybeSingle();
  if (error) throw error;
  const access = z.nullable(accessSchema).parse(data);
  return access && { keyHint: access.key_hint, freeLeft: access.free_left };
}

/** 서버가 Anthropic에 키를 확인한 뒤 암호화해 저장한다. */
export const saveAiKey = (teamId: string, key: string) => postJson("/api/ai-key", { teamId, key });

export async function deleteAiKey(teamId: string): Promise<void> {
  const { error } = await getDb().rpc("delete_ai_key", { p_workspace_id: teamId });
  if (error) throw error;
}

export const aiAccessQuery = (teamId: string) =>
  queryOptions({
    queryKey: ["teams", teamId, "ai-access"],
    queryFn: () => getAiAccess(teamId),
    // 만들 때마다 무료 횟수가 줄어드므로 화면을 열 때마다 다시 확인한다.
    refetchOnMount: "always",
  });
