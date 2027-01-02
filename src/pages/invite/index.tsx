import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import { acceptInvitation, previewInvitation } from "@/features/teams/api";
import {
  clearPendingInvite,
  getPendingInvite,
  resolveInviteToken,
} from "@/features/teams/invite-flow";
import { Button, ButtonLink } from "@/shared/ui/button";
import { ErrorNotice, Loading } from "@/shared/ui/feedback";
import { Page } from "@/shared/ui/page";
import login from "../login/login.module.scss";

export function InvitePage() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const token = resolveInviteToken(hash, getPendingInvite());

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

  if (preview.isPending) {
    return (
      <Page title="초대">
        <Loading>초대를 확인하는 중…</Loading>
      </Page>
    );
  }

  if (preview.isError) {
    return (
      <Page title="초대를 확인하지 못했어요">
        <ErrorNotice error={preview.error} onRetry={() => preview.refetch()}>
          연결 상태를 확인하고 다시 시도해 주세요.
        </ErrorNotice>
      </Page>
    );
  }

  if (!preview.data || !token) {
    return (
      <Page title="사용할 수 없는 초대 링크예요">
        <p>만료되었거나 새 링크로 바뀌었을 수 있어요. 팀 운영자에게 새 링크를 요청해 주세요.</p>
        <div>
          <ButtonLink to="/teams" variant="primary" onClick={clearPendingInvite}>
            내 팀으로
          </ButtonLink>
        </div>
      </Page>
    );
  }

  const { workspace_id, workspace_name, is_member } = preview.data;
  if (is_member) {
    return (
      <Page title={workspace_name}>
        <p>이미 참여 중인 팀이에요.</p>
        <div>
          <ButtonLink to={`/teams/${workspace_id}`} variant="primary" onClick={clearPendingInvite}>
            팀으로 이동
          </ButtonLink>
        </div>
      </Page>
    );
  }

  return (
    <Page title={`${workspace_name} 팀에 초대받았어요`}>
      <p>참여하면 팀원에게 내 이름과 프로필 사진이 보여요. 이메일은 보이지 않아요.</p>
      <div className={login.buttons}>
        <Button variant="primary" isPending={accept.isPending} onPress={() => accept.mutate(token)}>
          {accept.isPending ? "참여하는 중…" : "참여하기"}
        </Button>
        <ButtonLink to="/teams" onClick={clearPendingInvite}>
          참여하지 않기
        </ButtonLink>
        {accept.isError && (
          <ErrorNotice error={accept.error}>참여하지 못했어요. 다시 시도해 주세요.</ErrorNotice>
        )}
      </div>
    </Page>
  );
}
