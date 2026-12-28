import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { useSession } from "@/features/auth/use-session";
import { getSession, getSubmissions } from "@/features/sessions/api";
import { MySubmission } from "@/features/sessions/my-submission";
import { getTeamMembers } from "@/features/teams/api";
import { formatDay } from "@/shared/lib/date";
import { errorCode } from "@/shared/lib/error-code";
import { Markdown } from "@/shared/ui/markdown";
import { PageShell } from "@/shared/ui/page-shell";

export function SessionPage() {
  const { teamId = "", sessionId = "" } = useParams();
  const myId = useSession()?.user.id;
  const queryClient = useQueryClient();
  const queryKey = ["teams", teamId, "sessions", sessionId];

  const session = useQuery({ queryKey, queryFn: () => getSession(teamId, sessionId) });
  const enabled = Boolean(session.data);
  const members = useQuery({
    queryKey: ["teams", teamId, "members"],
    queryFn: () => getTeamMembers(teamId),
    enabled,
  });
  const submissions = useQuery({
    queryKey: [...queryKey, "submissions"],
    queryFn: () => getSubmissions(sessionId),
    enabled,
  });

  // 이미 불러온 내용이 있으면 새로고침에 실패해도 작성 중인 화면을 유지한다.
  const failed = [session, members, submissions].find((query) => query.isLoadingError);
  if (failed?.error) {
    return (
      <PageShell title="회차를 불러오지 못했어요">
        <p role="alert" className="text-sm">
          잠시 후 다시 시도해 주세요. (오류 코드: {errorCode(failed.error)})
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

  if (session.data === null) {
    return (
      <PageShell title="회차를 찾을 수 없어요">
        <p className="text-zinc-600 dark:text-zinc-400">
          주소가 잘못되었거나 참여하지 않은 팀의 회차예요.
        </p>
        <Link to="/" className="self-start text-sm underline">
          홈으로
        </Link>
      </PageShell>
    );
  }

  if (!session.data || !members.data || !submissions.data || !myId) {
    return <PageShell title="불러오는 중…" />;
  }

  const names = new Map(members.data.map((m) => [m.user_id, m.profiles.display_name]));
  const authorIds = new Set(submissions.data.map(({ author_id }) => author_id));
  const missing = members.data.filter(({ user_id }) => !authorIds.has(user_id));
  const others = submissions.data.filter(({ author_id }) => author_id !== myId);

  return (
    <PageShell title={session.data.title}>
      <p className="text-zinc-600 dark:text-zinc-400">{formatDay(session.data.held_on)}</p>

      <section className="flex flex-col gap-1">
        <h2 className="font-semibold">제출 현황</h2>
        <p className="text-sm">
          멤버 {members.data.length}명 중 {members.data.length - missing.length}명이 제출했어요.
        </p>
        {missing.length > 0 && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            아직 내지 않은 사람:{" "}
            {missing.map((m) => m.profiles.display_name ?? "이름 없음").join(", ")}
          </p>
        )}
      </section>

      <MySubmission
        key={sessionId}
        teamId={teamId}
        sessionId={sessionId}
        submission={submissions.data.find(({ author_id }) => author_id === myId)}
      />

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">팀원의 정리</h2>
        {others.length === 0 && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">아직 올라온 정리가 없어요.</p>
        )}
        {others.map(({ id, author_id, body }) => (
          <details key={id} className="rounded-lg border border-zinc-200 dark:border-zinc-800">
            <summary className="cursor-pointer p-4 font-medium">
              {names.has(author_id) ? (names.get(author_id) ?? "이름 없음") : "팀을 나간 멤버"}
            </summary>
            <div className="px-4 pb-4">
              <Markdown>{body}</Markdown>
            </div>
          </details>
        ))}
      </section>

      <Link to={`/teams/${teamId}`} className="self-start text-sm underline">
        팀으로
      </Link>
    </PageShell>
  );
}
