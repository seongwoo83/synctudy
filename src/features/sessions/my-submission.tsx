import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { errorCode } from "@/shared/lib/error-code";
import { useUnsavedWarning } from "@/shared/lib/use-unsaved-warning";
import { Markdown } from "@/shared/ui/markdown";
import { createSubmission, deleteSubmission, type Submission, updateSubmission } from "./api";
import { bodyLength, canSubmit, MAX_BODY_LENGTH } from "./submission-body";

type Props = { teamId: string; sessionId: string; submission: Submission | undefined };

/** base: 편집을 시작할 때 저장되어 있던 정리. 처음 쓰는 글이면 undefined */
type Draft = { body: string; base: Submission | undefined };

export function MySubmission({ teamId, sessionId, submission }: Props) {
  const queryClient = useQueryClient();
  // null이면 편집 중이 아니다. 편집 중에는 목록을 다시 불러와도 입력한 내용을 덮어쓰지 않는다.
  const [draft, setDraft] = useState<Draft | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);

  const submissionsKey = ["teams", teamId, "sessions", sessionId, "submissions"];

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: submissionsKey });
    // 새로 들어온 멤버의 이름이 빠지지 않도록 함께 갱신한다.
    void queryClient.invalidateQueries({ queryKey: ["teams", teamId, "members"] });
  }

  /** 다시 불러오기에 실패해도 저장 결과가 보이도록 캐시에 먼저 반영한다. */
  async function applyToCache(id: string, saved?: Submission) {
    await queryClient.cancelQueries({ queryKey: submissionsKey });
    queryClient.setQueryData<Submission[]>(submissionsKey, (list = []) => {
      const others = list.filter((item) => item.id !== id);
      return saved ? [...others, saved] : others;
    });
  }

  function closeEditor() {
    moveFocus.current = true;
    setPreviewing(false);
    setDraft(null);
  }

  const save = useMutation({
    mutationFn: ({ body, base }: Draft) =>
      base ? updateSubmission(base, body) : createSubmission(teamId, sessionId, body),
    onSuccess: async (saved) => {
      await applyToCache(saved.id, saved);
      closeEditor();
    },
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: deleteSubmission,
    onSuccess: async (_data, id) => {
      await applyToCache(id);
      moveFocus.current = true;
    },
    onSettled: refresh,
  });

  useUnsavedWarning(draft !== null && draft.body !== (draft.base?.body ?? ""));

  // 누른 버튼이 사라지면 키보드 포커스를 다음에 쓸 곳으로 옮긴다.
  const editing = !submission || draft !== null;
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (editing ? textareaRef : editButtonRef).current?.focus();
  }, [editing]);

  if (submission && draft === null) {
    return (
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">내 정리</h2>
        <div className="max-h-96 overflow-y-auto rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <Markdown>{submission.body}</Markdown>
        </div>
        <div className="flex gap-4 text-sm">
          <button
            ref={editButtonRef}
            type="button"
            disabled={remove.isPending}
            onClick={() => {
              save.reset();
              remove.reset();
              moveFocus.current = true;
              setDraft({ body: submission.body, base: submission });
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

  const body = draft?.body ?? "";
  const length = bodyLength(body);
  // 편집하는 동안 다른 탭이나 기기에서 저장하거나 삭제했다.
  const conflicted =
    draft !== null && !save.isPending && draft.base?.updated_at !== submission?.updated_at;

  function saveLabel(): string {
    if (save.isPending) return "저장하는 중…";
    if (conflicted && submission) return "이 내용으로 덮어쓰기";
    return submission ? "저장" : "제출";
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        // 바뀐 내용을 보여준 상태에서 눌렀다면 지금 저장된 글을 기준으로 저장한다.
        if (canSubmit(body)) save.mutate({ body, base: submission });
      }}
      className="flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-4">
        <label htmlFor="submission-body" className="font-semibold">
          내 정리
        </label>
        <button
          type="button"
          aria-pressed={previewing}
          onClick={() => setPreviewing(!previewing)}
          className="cursor-pointer rounded-lg border border-zinc-300 px-3 py-1 text-sm aria-pressed:bg-zinc-900 aria-pressed:text-white dark:border-zinc-700 dark:aria-pressed:bg-zinc-100 dark:aria-pressed:text-zinc-900"
        >
          미리보기
        </button>
      </div>
      {previewing && (
        <div className="min-h-72 rounded-lg border border-zinc-300 p-4 dark:border-zinc-700">
          {body.trim() ? (
            <Markdown>{body}</Markdown>
          ) : (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">아직 작성한 내용이 없어요.</p>
          )}
        </div>
      )}
      <textarea
        ref={textareaRef}
        id="submission-body"
        value={body}
        hidden={previewing}
        readOnly={save.isPending}
        onChange={(event) =>
          setDraft({ body: event.target.value, base: draft ? draft.base : submission })
        }
        rows={14}
        placeholder="스터디에서 정리한 내용을 붙여넣어 주세요. 마크다운을 쓸 수 있어요."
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
      {conflicted && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-lg border border-amber-500 p-3 text-sm"
        >
          {submission ? (
            <>
              <p>
                작성하는 동안 다른 탭이나 기기에서 내 정리가 저장됐어요. 덮어쓰면 아래 내용은
                사라져요.
              </p>
              <div className="max-h-48 overflow-y-auto">
                <Markdown>{submission.body}</Markdown>
              </div>
            </>
          ) : (
            <p>작성하는 동안 다른 탭이나 기기에서 내 정리가 삭제됐어요. 제출하면 새로 올라가요.</p>
          )}
        </div>
      )}
      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={save.isPending || !canSubmit(body)}
          className="h-10 cursor-pointer rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white disabled:cursor-default disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {saveLabel()}
        </button>
        {submission && (
          <button
            type="button"
            disabled={save.isPending}
            onClick={closeEditor}
            className="cursor-pointer text-sm underline disabled:cursor-default disabled:opacity-60"
          >
            취소
          </button>
        )}
      </div>
      {save.isError && !conflicted && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          저장하지 못했어요. 입력한 내용은 그대로 있으니 다시 시도해 주세요. (오류 코드:{" "}
          {errorCode(save.error)})
        </p>
      )}
    </form>
  );
}
