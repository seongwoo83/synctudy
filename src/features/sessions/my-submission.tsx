import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { errorCode } from "@/shared/lib/error-code";
import { createSubmission, deleteSubmission, type Submission, updateSubmission } from "./api";
import { bodyLength, canSubmit, MAX_BODY_LENGTH } from "./submission-body";

type Props = { teamId: string; sessionId: string; submission: Submission | undefined };

export function MySubmission({ teamId, sessionId, submission }: Props) {
  const queryClient = useQueryClient();
  // null이면 편집 중이 아니다. 편집 중에는 목록을 다시 불러와도 입력한 내용을 덮어쓰지 않는다.
  const [draft, setDraft] = useState<string | null>(null);
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["teams", teamId, "sessions", sessionId] });

  const save = useMutation({
    mutationFn: (body: string) =>
      submission
        ? updateSubmission(submission.id, body)
        : createSubmission(teamId, sessionId, body),
    onSuccess: async () => {
      await refresh();
      setDraft(null);
    },
    // 다른 탭에서 이미 제출했거나 삭제했을 수 있어 최신 상태를 다시 확인한다.
    onError: refresh,
  });
  const remove = useMutation({
    mutationFn: deleteSubmission,
    onSettled: refresh,
  });

  if (submission && draft === null) {
    return (
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">내 정리</h2>
        <p className="max-h-96 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          {submission.body}
        </p>
        <div className="flex gap-4 text-sm">
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => {
              save.reset();
              remove.reset();
              setDraft(submission.body);
            }}
            className="cursor-pointer underline disabled:cursor-default disabled:opacity-60"
          >
            수정
          </button>
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => {
              if (window.confirm("내 정리를 삭제할까요? 되돌릴 수 없어요.")) {
                remove.mutate(submission.id);
              }
            }}
            className="cursor-pointer underline disabled:cursor-default disabled:opacity-60"
          >
            삭제
          </button>
        </div>
        {remove.isError && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            삭제하지 못했어요. 다시 시도해 주세요. (오류 코드: {errorCode(remove.error)})
          </p>
        )}
      </section>
    );
  }

  const body = draft ?? "";
  const length = bodyLength(body);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (canSubmit(body)) save.mutate(body);
      }}
      className="flex flex-col gap-3"
    >
      <label htmlFor="submission-body" className="font-semibold">
        내 정리
      </label>
      <textarea
        id="submission-body"
        value={body}
        readOnly={save.isPending}
        onChange={(event) => setDraft(event.target.value)}
        rows={14}
        placeholder="스터디에서 정리한 내용을 붙여넣어 주세요."
        aria-describedby="submission-hint"
        className="rounded-lg border border-zinc-300 bg-transparent p-3 text-sm dark:border-zinc-700"
      />
      {/* maxLength는 붙여넣은 글을 말없이 자르므로 쓰지 않고 글자 수로 알려준다. */}
      <p
        id="submission-hint"
        className={`text-sm ${length > MAX_BODY_LENGTH ? "text-red-600 dark:text-red-400" : "text-zinc-600 dark:text-zinc-400"}`}
      >
        {length.toLocaleString()} / {MAX_BODY_LENGTH.toLocaleString()}자 · 제출하면 팀원 모두가 볼
        수 있어요.
      </p>
      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={save.isPending || !canSubmit(body)}
          className="h-10 cursor-pointer rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white disabled:cursor-default disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {save.isPending ? "저장하는 중…" : submission ? "저장" : "제출"}
        </button>
        {submission && (
          <button
            type="button"
            disabled={save.isPending}
            onClick={() => setDraft(null)}
            className="cursor-pointer text-sm underline disabled:cursor-default disabled:opacity-60"
          >
            취소
          </button>
        )}
      </div>
      {save.isError && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          저장하지 못했어요. 입력한 내용은 그대로 있으니 다시 시도해 주세요. (오류 코드:{" "}
          {errorCode(save.error)})
        </p>
      )}
    </form>
  );
}
