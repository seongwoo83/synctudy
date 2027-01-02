import { useMutation, useQueryClient } from "@tanstack/react-query";
import { progressQuery } from "@/features/sessions/api";
import { deleteDraft, saveVersion, type Version, versionsQuery } from "./api";

/** 정본 저장, 확정, 초안 지우기 */
export function useVersionMutations(teamId: string, sessionId: string) {
  const queryClient = useQueryClient();
  const { queryKey } = versionsQuery(teamId, sessionId);

  /** 다시 불러오기에 실패해도 결과가 보이도록 캐시에 먼저 반영한다. */
  async function applyToCache(id: string, saved?: Version) {
    await queryClient.cancelQueries({ queryKey });
    queryClient.setQueryData(queryKey, (versions = []) => {
      const others = versions.filter((version) => version.id !== id);
      return saved ? [saved, ...others] : others;
    });
  }
  function refresh() {
    void queryClient.invalidateQueries({ queryKey });
    void queryClient.invalidateQueries({ queryKey: progressQuery(teamId).queryKey });
  }

  const save = useMutation({
    mutationFn: saveVersion,
    onSuccess: (saved) => applyToCache(saved.id, saved),
    onSettled: refresh,
  });
  const discard = useMutation({
    mutationFn: deleteDraft,
    onSuccess: (_data, id) => applyToCache(id),
    onSettled: refresh,
  });
  return { save, discard };
}
