import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router";
import { acceptInvitation, previewInvitation } from "@/features/teams/api";
import { clearPendingInvite, getPendingInvite, tokenFromHash } from "@/features/teams/invite-flow";
import { errorCode } from "@/shared/lib/error-code";
import { PageShell } from "@/shared/ui/page-shell";

export function InvitePage() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const token = tokenFromHash(hash) ?? getPendingInvite();

  const preview = useQuery({
    queryKey: ["invitation", token],
    queryFn: () => (token ? previewInvitation(token) : null),
  });
  const accept = useMutation({
    mutationFn: acceptInvitation,
    onSuccess: async (teamId) => {
      clearPendingInvite();
      await queryClient.invalidateQueries({ queryKey: ["teams"] });
      navigate(`/teams/${teamId}`, { replace: true });
    },
    // 그사이 만료되었거나 재발급되었을 수 있다.
    onError: () => preview.refetch(),
  });

  if (preview.isPending) return <PageShell title="초대를 확인하는 중…" />;

  if (preview.isError) {
    return (
      <PageShell title="초대를 확인하지 못했어요">
        <p role="alert" className="text-sm">
          잠시 후 다시 시도해 주세요. (오류 코드: {errorCode(preview.error)})
        </p>
        <button
          type="button"
          onClick={() => preview.refetch()}
          className="cursor-pointer self-start text-sm underline"
        >
          다시 시도
        </button>
      </PageShell>
    );
  }

  if (!preview.data || !token) {
    return (
      <PageShell title="사용할 수 없는 초대 링크예요">
        <p className="text-zinc-600 dark:text-zinc-400">
          만료되었거나 새 링크로 바뀌었을 수 있어요. 팀 운영자에게 새 링크를 요청해 주세요.
        </p>
        <Link to="/" onClick={clearPendingInvite} className="self-start text-sm underline">
          홈으로
        </Link>
      </PageShell>
    );
  }

  const { workspace_id, workspace_name, is_member } = preview.data;
  if (is_member) {
    return (
      <PageShell title={workspace_name}>
        <p className="text-zinc-600 dark:text-zinc-400">이미 참여 중인 팀이에요.</p>
        <Link
          to={`/teams/${workspace_id}`}
          onClick={clearPendingInvite}
          className="self-start text-sm underline"
        >
          팀으로 이동
        </Link>
      </PageShell>
    );
  }

  return (
    <PageShell title={`${workspace_name} 팀에 초대받았어요`}>
      <p className="text-zinc-600 dark:text-zinc-400">
        참여하면 팀원에게 내 이름과 프로필 사진이 보여요. 이메일은 보이지 않습니다.
      </p>
      <div className="flex items-center gap-4">
        <button
          type="button"
          disabled={accept.isPending}
          onClick={() => accept.mutate(token)}
          className="h-12 cursor-pointer rounded-xl bg-zinc-900 px-5 font-medium text-white disabled:cursor-default disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {accept.isPending ? "참여하는 중…" : "참여하기"}
        </button>
        <Link to="/" onClick={clearPendingInvite} className="text-sm underline">
          참여하지 않기
        </Link>
      </div>
      {accept.isError && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          참여하지 못했어요. 다시 시도해 주세요. (오류 코드: {errorCode(accept.error)})
        </p>
      )}
    </PageShell>
  );
}
