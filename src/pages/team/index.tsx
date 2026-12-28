import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router";
import { useSession } from "@/features/auth/use-session";
import { SessionSection } from "@/features/sessions/session-section";
import { getTeam, getTeamMembers, removeMember, type TeamMember } from "@/features/teams/api";
import { InviteSection } from "@/features/teams/invite-section";
import { errorCode } from "@/shared/lib/error-code";
import { PageShell } from "@/shared/ui/page-shell";

export function TeamPage() {
  const { teamId = "" } = useParams();
  const session = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const team = useQuery({ queryKey: ["teams", teamId], queryFn: () => getTeam(teamId) });
  const members = useQuery({
    queryKey: ["teams", teamId, "members"],
    queryFn: () => getTeamMembers(teamId),
    enabled: Boolean(team.data),
  });

  const myId = session?.user.id;
  const isOwner = members.data?.some(({ user_id, role }) => user_id === myId && role === "owner");

  const remove = useMutation({
    mutationFn: (userId: string) => removeMember(teamId, userId),
    onSuccess: async (_data, userId) => {
      if (userId === myId) navigate("/", { replace: true });
      await queryClient.invalidateQueries({ queryKey: ["teams"] });
    },
  });

  function handleRemove({ user_id, profiles }: TeamMember) {
    const message =
      user_id === myId
        ? "팀에서 나갈까요? 다시 참여하려면 초대 링크가 필요해요."
        : `${profiles.display_name ?? "이 멤버"}님을 내보낼까요? 지금 초대 링크도 무효가 됩니다.`;
    if (window.confirm(message)) remove.mutate(user_id);
  }

  if (team.isPending) return <PageShell title="불러오는 중…" />;

  // 이미 불러온 내용이 있으면 새로고침에 실패해도 입력 중인 화면을 유지한다.
  const loadError = [team, members].find((query) => query.isLoadingError)?.error;
  if (loadError) {
    return (
      <PageShell title="팀을 불러오지 못했어요">
        <p role="alert" className="text-sm">
          잠시 후 다시 시도해 주세요. (오류 코드: {errorCode(loadError)})
        </p>
        <button
          type="button"
          onClick={() => queryClient.refetchQueries({ queryKey: ["teams", teamId] })}
          className="cursor-pointer self-start text-sm underline"
        >
          다시 시도
        </button>
      </PageShell>
    );
  }

  if (!team.data) {
    return (
      <PageShell title="팀을 찾을 수 없어요">
        <p className="text-zinc-600 dark:text-zinc-400">
          주소가 잘못되었거나 참여하지 않은 팀이에요.
        </p>
        <Link to="/" className="self-start text-sm underline">
          홈으로
        </Link>
      </PageShell>
    );
  }

  return (
    <PageShell title={team.data.name}>
      <SessionSection key={teamId} teamId={teamId} isOwner={isOwner ?? false} />

      <section>
        <h2 className="font-semibold">멤버</h2>
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {members.data?.map((member) => {
            const isMe = member.user_id === myId;
            return (
              <li key={member.user_id} className="flex items-center gap-3 py-3">
                {member.profiles.avatar_url ? (
                  <img
                    src={member.profiles.avatar_url}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="size-8 rounded-full object-cover"
                  />
                ) : (
                  <span className="size-8 rounded-full bg-zinc-200 dark:bg-zinc-800" />
                )}
                <span className="min-w-0 flex-1 truncate">
                  {member.profiles.display_name ?? "이름 없음"}
                  {isMe && " (나)"}
                </span>
                {member.role === "owner" && (
                  <span className="text-sm text-zinc-600 dark:text-zinc-400">운영자</span>
                )}
                {member.role !== "owner" && (isOwner || isMe) && (
                  <button
                    type="button"
                    disabled={remove.isPending}
                    onClick={() => handleRemove(member)}
                    className="cursor-pointer text-sm underline disabled:cursor-default disabled:opacity-60"
                  >
                    {isMe ? "나가기" : "내보내기"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {remove.isError && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            처리하지 못했어요. 다시 시도해 주세요. (오류 코드: {errorCode(remove.error)})
          </p>
        )}
      </section>

      {isOwner && <InviteSection key={teamId} teamId={teamId} />}

      <Link to="/" className="self-start text-sm underline">
        홈으로
      </Link>
    </PageShell>
  );
}
