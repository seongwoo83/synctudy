import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router";
import { useSession } from "@/features/auth/use-session";
import { SessionSection } from "@/features/sessions/session-section";
import { membersQuery, removeMember, type TeamMember, teamQuery } from "@/features/teams/api";
import { InviteSection } from "@/features/teams/invite-section";
import { Button, ButtonLink } from "@/shared/ui/button";
import { confirm } from "@/shared/ui/confirm";
import { ErrorNotice, Loading } from "@/shared/ui/feedback";
import list from "@/shared/ui/list.module.scss";
import { Page, Section } from "@/shared/ui/page";
import styles from "./team.module.scss";

const HOME = { to: "/teams", label: "내 팀" };

function Avatar({ profiles: { avatar_url, display_name } }: TeamMember) {
  if (!avatar_url) {
    return (
      <span aria-hidden="true" className={styles.avatar}>
        {[...(display_name ?? "?")][0]}
      </span>
    );
  }
  return (
    <img
      src={avatar_url}
      alt=""
      width={36}
      height={36}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={styles.avatar}
    />
  );
}

export function TeamPage() {
  const { teamId = "" } = useParams();
  const session = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const team = useQuery(teamQuery(teamId));
  const members = useQuery(membersQuery(teamId));

  const myId = session?.user.id;
  const isOwner =
    members.data?.some(({ user_id, role }) => user_id === myId && role === "owner") ?? false;

  const remove = useMutation({
    mutationFn: (userId: string) => removeMember(teamId, userId),
    onSuccess: async (_data, userId) => {
      if (userId === myId) navigate("/teams", { replace: true });
      // 멤버 목록과 초대 링크는 팀 목록과 별개로 캐시된다.
      // 내보내면 링크도 무효가 되므로 화면의 기존 링크를 즉시 숨긴다.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["teams", teamId, "members"] }),
        queryClient.invalidateQueries({ queryKey: ["teams", teamId, "invitation"] }),
        queryClient.invalidateQueries({ queryKey: ["teams"], exact: true }),
      ]);
    },
  });

  async function handleRemove({ user_id, profiles }: TeamMember) {
    const confirmed = await confirm(
      user_id === myId
        ? {
            title: "팀에서 나갈까요?",
            body: "내 정리는 팀에 남아요. 다시 참여하려면 초대 링크가 필요해요. 남기고 싶지 않은 정리는 먼저 지워 주세요.",
            confirmLabel: "나가기",
          }
        : {
            title: `${profiles.display_name ?? "이 멤버"}님을 내보낼까요?`,
            body: "지금 쓰고 있는 초대 링크도 무효가 돼요.",
            confirmLabel: "내보내기",
          },
    );
    if (confirmed) remove.mutate(user_id);
  }

  // 이미 불러온 내용이 있으면 새로고침에 실패해도 입력 중인 화면을 유지한다.
  const failed = [team, members].find((query) => query.isLoadingError);
  if (failed) {
    return (
      <Page title="팀을 불러오지 못했어요" back={HOME}>
        <ErrorNotice
          error={failed.error}
          onRetry={() => queryClient.refetchQueries({ queryKey: ["teams", teamId] })}
        >
          연결 상태를 확인하고 다시 시도해 주세요.
        </ErrorNotice>
      </Page>
    );
  }

  if (team.isPending) {
    return (
      <Page title="팀" back={HOME} wide>
        <Loading />
      </Page>
    );
  }

  if (!team.data) {
    return (
      <Page title="팀을 찾을 수 없어요">
        <p>주소가 잘못되었거나 참여하지 않은 팀이에요.</p>
        <div>
          <ButtonLink to="/teams" variant="primary">
            내 팀으로
          </ButtonLink>
        </div>
      </Page>
    );
  }

  return (
    <Page title={team.data.name} back={HOME} wide>
      <div className={styles.columns}>
        <SessionSection
          key={teamId}
          teamId={teamId}
          isOwner={isOwner}
          memberIds={members.data?.map(({ user_id }) => user_id) ?? []}
        />

        <div id="team-invite" className={styles.side}>
          {isOwner && <InviteSection key={teamId} teamId={teamId} />}

          <Section title={members.data ? `멤버 ${members.data.length}명` : "멤버"}>
            {remove.isError && (
              <ErrorNotice error={remove.error}>처리하지 못했어요. 다시 시도해 주세요.</ErrorNotice>
            )}
            <ul className={list.list}>
              {members.data?.map((member) => {
                const isMe = member.user_id === myId;
                const name = member.profiles.display_name ?? "이름 없음";
                return (
                  <li key={member.user_id} className={`${list.row} ${styles.member}`}>
                    <Avatar {...member} />
                    <span className={list.main}>
                      {name}
                      {isMe && " (나)"}
                    </span>
                    {member.role === "owner" && <span className={styles.role}>운영자</span>}
                    {member.role !== "owner" && (isOwner || isMe) && (
                      <Button
                        variant="raised"
                        isDisabled={remove.isPending}
                        aria-label={isMe ? "팀에서 나가기" : `${name} 내보내기`}
                        onPress={() => handleRemove(member)}
                      >
                        {isMe ? "나가기" : "내보내기"}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Section>
        </div>
      </div>
    </Page>
  );
}
