import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SubmitEvent } from "react";
import { Link, useNavigate } from "react-router";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { useSession } from "@/features/auth/use-session";
import { createTeam, getTeams } from "@/features/teams/api";
import { errorCode } from "@/shared/lib/error-code";
import { PageShell } from "@/shared/ui/page-shell";

export function HomePage() {
  const session = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const teams = useQuery({ queryKey: ["teams"], queryFn: getTeams });
  const create = useMutation({
    mutationFn: createTeam,
    onSuccess: async (teamId) => {
      await queryClient.invalidateQueries({ queryKey: ["teams"] });
      navigate(`/teams/${teamId}`);
    },
  });

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    if (name) create.mutate(name);
  }

  return (
    <PageShell title="Synctudy">
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">내 팀</h2>
        {teams.isPending && <p className="text-sm">불러오는 중…</p>}
        {teams.isError && (
          <div role="alert" className="flex items-center gap-3 text-sm">
            <span>팀을 불러오지 못했어요. (오류 코드: {errorCode(teams.error)})</span>
            <button
              type="button"
              onClick={() => teams.refetch()}
              className="cursor-pointer underline"
            >
              다시 시도
            </button>
          </div>
        )}
        {teams.data?.length === 0 && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            아직 참여한 팀이 없어요. 팀을 만들거나 초대 링크로 참여해 주세요.
          </p>
        )}
        {teams.data && teams.data.length > 0 && (
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {teams.data.map(({ id, name }) => (
              <li key={id}>
                <Link to={`/teams/${id}`} className="block py-3 font-medium hover:underline">
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <label htmlFor="team-name" className="font-semibold">
          팀 만들기
        </label>
        <div className="flex gap-2">
          <input
            id="team-name"
            name="name"
            required
            maxLength={50}
            autoComplete="off"
            placeholder="예: CS 스터디"
            className="h-10 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 dark:border-zinc-700"
          />
          <button
            type="submit"
            disabled={create.isPending}
            className="h-10 shrink-0 cursor-pointer rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white disabled:cursor-default disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
          >
            만들기
          </button>
        </div>
        {create.isError && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            팀을 만들지 못했어요. 다시 시도해 주세요. (오류 코드: {errorCode(create.error)})
          </p>
        )}
      </form>

      <div className="flex items-center gap-4">
        <span className="text-sm">{session?.user.email}</span>
        <Link to="/settings/accounts" className="text-sm underline">
          계정 연결
        </Link>
        <SignOutButton />
      </div>
    </PageShell>
  );
}
