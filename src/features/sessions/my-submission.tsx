import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { FieldError } from "react-aria-components/FieldError";
import { Label } from "react-aria-components/Label";
import { Text } from "react-aria-components/Text";
import { TextArea } from "react-aria-components/TextArea";
import { TextField } from "react-aria-components/TextField";
import { useUnsavedWarning } from "@/shared/lib/use-unsaved-warning";
import { Button, ToggleButton } from "@/shared/ui/button";
import { confirm } from "@/shared/ui/confirm";
import { ErrorNotice } from "@/shared/ui/feedback";
import field from "@/shared/ui/field.module.scss";
import { Markdown } from "@/shared/ui/lazy-markdown";
import { Section } from "@/shared/ui/page";
import page from "@/shared/ui/page.module.scss";
import {
  createSubmission,
  deleteSubmission,
  type Submission,
  submissionsQuery,
  submittersQuery,
  updateSubmission,
} from "./api";
import { type Draft, readDraft, writeDraft } from "./draft-storage";
import styles from "./my-submission.module.scss";
import { bodyLength, canSubmit, MAX_BODY_LENGTH } from "./submission-body";

type Props = {
  teamId: string;
  sessionId: string;
  userId: string;
  submission: Submission | undefined;
};

export function MySubmission({ teamId, sessionId, userId, submission }: Props) {
  const queryClient = useQueryClient();
  // null이면 편집 중이 아니다. 편집 중에는 목록을 다시 불러와도 입력한 내용을 덮어쓰지 않는다.
  const [initialDraft] = useState(() => readDraft(userId, sessionId));
  const [draft, setDraft] = useState(initialDraft);
  const [restored, setRestored] = useState(initialDraft !== null);
  const [previewing, setPreviewing] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);

  const submissionsKey = submissionsQuery(teamId, sessionId).queryKey;

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: submissionsKey });
    void queryClient.invalidateQueries({ queryKey: submittersQuery(teamId).queryKey });
    // 새로 들어온 멤버의 이름이 빠지지 않도록 함께 갱신한다.
    void queryClient.invalidateQueries({ queryKey: ["teams", teamId, "members"] });
  }

  /** 다시 불러오기에 실패해도 저장 결과가 보이도록 캐시에 먼저 반영한다. */
  async function applyToCache(id: string, saved?: Submission) {
    await queryClient.cancelQueries({ queryKey: submissionsKey });
    queryClient.setQueryData(submissionsKey, (list = []) => {
      const others = list.filter((item) => item.id !== id);
      return saved ? [...others, saved] : others;
    });
  }

  function closeEditor() {
    moveFocus.current = true;
    setPreviewing(false);
    setRestored(false);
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

  const unsaved = draft !== null && draft.body !== (draft.base?.body ?? "");
  useEffect(() => {
    writeDraft(userId, sessionId, unsaved ? draft : null);
  }, [userId, sessionId, unsaved, draft]);
  useUnsavedWarning(unsaved, () => writeDraft(userId, sessionId, null));

  async function handleCancel() {
    const confirmed =
      !unsaved ||
      (await confirm({
        title: submission ? "수정한 내용을 버릴까요?" : "초안을 버릴까요?",
        body: submission ? "저장된 정리는 그대로 남아요." : "아직 제출하지 않은 내용이 사라져요.",
        confirmLabel: "버리기",
        cancelLabel: "계속 작성",
      }));
    if (confirmed) closeEditor();
  }

  // 누른 버튼이 사라지면 키보드 포커스를 다음에 쓸 곳으로 옮긴다.
  const editing = !submission || draft !== null;
  // 새 글의 초안을 버리면 editing은 계속 true지만 버튼이 사라져 draft 변경에도 포커스를 옮긴다.
  // biome-ignore lint/correctness/useExhaustiveDependencies: draft 변화가 포커스 이동의 신호다.
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (editing ? textareaRef : editButtonRef).current?.focus();
  }, [editing, draft]);

  async function handleRemove(id: string) {
    const confirmed = await confirm({
      title: "내 정리를 삭제할까요?",
      body: "되돌릴 수 없어요.",
      confirmLabel: "삭제",
    });
    if (confirmed) remove.mutate(id);
  }

  if (submission && draft === null) {
    return (
      <Section
        title="내 정리"
        action={
          <div className={styles.actions}>
            <Button
              variant="quiet"
              isDisabled={remove.isPending}
              onPress={() => handleRemove(submission.id)}
            >
              삭제
            </Button>
            <Button
              ref={editButtonRef}
              isDisabled={remove.isPending}
              onPress={() => {
                save.reset();
                remove.reset();
                moveFocus.current = true;
                setDraft({ body: submission.body, base: submission });
              }}
            >
              수정
            </Button>
          </div>
        }
      >
        {remove.isError && (
          <ErrorNotice error={remove.error}>삭제하지 못했어요. 다시 시도해 주세요.</ErrorNotice>
        )}
        <div className={styles.body}>
          <Markdown>{submission.body}</Markdown>
        </div>
      </Section>
    );
  }

  const body = draft?.body ?? "";
  const length = bodyLength(body);
  const isOver = length > MAX_BODY_LENGTH;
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
        if (canSubmit(body) && !save.isPending) save.mutate({ body, base: submission });
      }}
    >
      <TextField
        value={body}
        isReadOnly={save.isPending}
        isInvalid={isOver}
        onChange={(value) => setDraft({ body: value, base: draft ? draft.base : submission })}
        className={styles.form ?? ""}
      >
        <div className={page.sectionHead}>
          <h2>
            <Label>내 정리</Label>
          </h2>
          <ToggleButton isSelected={previewing} onChange={setPreviewing}>
            미리보기
          </ToggleButton>
        </div>
        {restored && (
          <p role="status" className={styles.restored}>
            이 탭에 남아 있던 내용을 불러왔어요.{" "}
            {submission ? "저장해야 팀원에게 보여요." : "제출해야 팀원에게 보여요."}
          </p>
        )}
        {previewing && (
          <div className={`${styles.body} ${styles.preview}`}>
            {body.trim() ? <Markdown>{body}</Markdown> : <p>아직 작성한 내용이 없어요.</p>}
          </div>
        )}
        <TextArea
          ref={textareaRef}
          hidden={previewing}
          placeholder="스터디에서 정리한 내용을 붙여넣어 주세요. 마크다운을 쓸 수 있어요."
          className={`${field.input} ${styles.textarea}`}
        />
        <div>
          {/* maxLength는 붙여넣은 글을 말없이 자르므로 쓰지 않고 글자 수로 알려준다. */}
          <Text slot="description" className={styles.hint}>
            <span>제출하면 팀원 모두가 볼 수 있고, 리포트와 정본을 만들 때 AI로 처리돼요.</span>
            <span className={isOver ? `${styles.count} ${styles.over}` : styles.count}>
              {length.toLocaleString()} / {MAX_BODY_LENGTH.toLocaleString()}자
            </span>
          </Text>
          {/* 글자를 칠 때마다가 아니라 한도를 넘는 순간에만 읽어 준다. */}
          <div role="status">
            {isOver && (
              <FieldError className={field.error ?? ""}>
                {MAX_BODY_LENGTH.toLocaleString()}자를 넘어 제출할 수 없어요. 내용을 줄여 주세요.
              </FieldError>
            )}
          </div>
        </div>
        {conflicted && (
          <div role="alert" className={styles.conflict}>
            {submission ? (
              <>
                <p>
                  작성하는 동안 다른 탭이나 기기에서 내 정리가 저장됐어요. 덮어쓰면 아래 내용은
                  사라져요.
                </p>
                <div>
                  <Markdown>{submission.body}</Markdown>
                </div>
              </>
            ) : (
              <p>
                작성하는 동안 다른 탭이나 기기에서 내 정리가 삭제됐어요. 제출하면 새로 올라가요.
              </p>
            )}
          </div>
        )}
        {save.isError && !conflicted && (
          <ErrorNotice error={save.error}>
            저장하지 못했어요. 입력한 내용은 그대로 있으니 다시 시도해 주세요.
          </ErrorNotice>
        )}
        <div className={styles.actions}>
          <Button
            type="submit"
            variant="primary"
            isPending={save.isPending}
            isDisabled={!canSubmit(body)}
          >
            {saveLabel()}
          </Button>
          {(submission || unsaved) && (
            <Button isDisabled={save.isPending} onPress={handleCancel}>
              {submission ? "취소" : "초안 버리기"}
            </Button>
          )}
        </div>
      </TextField>
    </form>
  );
}
