import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SubmitEvent } from "react";
import { Link, useNavigate } from "react-router";
import { formatDay, today } from "@/shared/lib/date";
import { errorCode } from "@/shared/lib/error-code";
import { createSession, getSessions } from "./api";

export function SessionSection({ teamId, isOwner }: { teamId: string; isOwner: boolean }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const queryKey = ["teams", teamId, "sessions"];

  const sessions = useQuery({ queryKey, queryFn: () => getSessions(teamId) });
  const create = useMutation({
    mutationFn: (input: { title: string; heldOn: string }) => createSession(teamId, input),
    onSuccess: async (sessionId) => {
      await queryClient.invalidateQueries({ queryKey });
      navigate(`/teams/${teamId}/sessions/${sessionId}`);
    },
  });

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title")).trim();
    if (title) create.mutate({ title, heldOn: String(form.get("heldOn")) });
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">회차</h2>
      {sessions.isPending && <p className="text-sm">불러오는 중…</p>}
      {sessions.isError && (
        <div role="alert" className="flex items-center gap-3 text-sm">
          <span>회차를 불러오지 못했어요. (오류 코드: {errorCode(sessions.error)})</span>
          <button
            type="button"
            onClick={() => sessions.refetch()}
            className="cursor-pointer underline"
          >
            다시 시도
          </button>
        </div>
      )}
      {sessions.data?.length === 0 && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {isOwner
            ? "아직 회차가 없어요. 첫 회차를 만들어 주세요."
            : "아직 회차가 없어요. 운영자가 만들면 여기에 보여요."}
        </p>
      )}
      {sessions.data && sessions.data.length > 0 && (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {sessions.data.map(({ id, title, held_on }) => (
            <li key={id}>
              <Link
                to={`/teams/${teamId}/sessions/${id}`}
                className="group flex items-baseline justify-between gap-4 py-3"
              >
                <span className="min-w-0 truncate font-medium group-hover:underline">{title}</span>
                <span className="shrink-0 text-sm text-zinc-600 dark:text-zinc-400">
                  {formatDay(held_on)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {isOwner && (
        <form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
          <input
            name="title"
            required
            maxLength={100}
            autoComplete="off"
            aria-label="회차 제목"
            placeholder="예: 1회차 프로세스와 스레드"
            className="h-10 min-w-48 flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 dark:border-zinc-700"
          />
          <input
            type="date"
            name="heldOn"
            required
            defaultValue={today()}
            min="2000-01-01"
            max="2100-12-31"
            aria-label="스터디 날짜"
            className="h-10 rounded-lg border border-zinc-300 bg-transparent px-3 dark:border-zinc-700"
          />
          <button
            type="submit"
            disabled={create.isPending}
            className="h-10 shrink-0 cursor-pointer rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white disabled:cursor-default disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
          >
            회차 만들기
          </button>
        </form>
      )}
      {create.isError && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          회차를 만들지 못했어요. 다시 시도해 주세요. (오류 코드: {errorCode(create.error)})
        </p>
      )}
    </section>
  );
}
