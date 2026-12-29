import { useEffect, useRef } from "react";
import { FieldError } from "react-aria-components/FieldError";
import { Label } from "react-aria-components/Label";
import { TextArea } from "react-aria-components/TextArea";
import { TextField } from "react-aria-components/TextField";
import type { SaveInput } from "@/features/canonical/api";
import { type Editing, writeEditing } from "@/features/canonical/edit-storage";
import {
  applyEdits,
  type DocStatement,
  type Edits,
  isSameEdits,
  isValidEdits,
  MAX_TEXT_LENGTH,
  setConclusion,
  setRemoved,
  setText,
  trimEdits,
} from "@/features/canonical/edits";
import type { useVersionMutations } from "@/features/canonical/use-versions";
import type { SavedCanonical } from "@/features/reports/api";
import type { NameOf } from "@/features/reports/report-parts";
import { useUnsavedWarning } from "@/shared/lib/use-unsaved-warning";
import { Button } from "@/shared/ui/button";
import { confirm } from "@/shared/ui/confirm";
import { ErrorNotice } from "@/shared/ui/feedback";
import field from "@/shared/ui/field.module.scss";
import list from "@/shared/ui/list.module.scss";
import { Section } from "@/shared/ui/page";
import styles from "./canonical.module.scss";
import { Sources } from "./sources";

type TextProps = {
  label: string;
  value: string;
  isRequired?: boolean;
  isReadOnly: boolean;
  placeholder?: string;
  onChange: (value: string) => void;
};

function TextInput({ label, value, isRequired, isReadOnly, placeholder, onChange }: TextProps) {
  const isBlank = isRequired && value.trim() === "";
  const isLong = value.length > MAX_TEXT_LENGTH;
  return (
    <TextField
      value={value}
      onChange={onChange}
      isReadOnly={isReadOnly}
      isInvalid={isBlank || isLong}
      className={field.field ?? ""}
    >
      <Label className={styles.label ?? ""}>{label}</Label>
      <TextArea rows={2} placeholder={placeholder} className={`${field.input} ${styles.input}`} />
      <FieldError className={field.error ?? ""}>
        {isLong
          ? `${MAX_TEXT_LENGTH.toLocaleString()}자까지 쓸 수 있어요.`
          : "문장을 비워 둘 수 없어요. 필요 없는 문장은 빼기를 눌러 주세요."}
      </FieldError>
    </TextField>
  );
}

type Props = {
  userId: string;
  sessionId: string;
  run: SavedCanonical;
  editing: Editing;
  /** 고치기 전의 내용 */
  original: Edits;
  /** 지금 저장되어 있는 마지막 판의 updated_at */
  latestBase: string | null;
  nameOf: NameOf;
  save: ReturnType<typeof useVersionMutations>["save"];
  onChange: (editing: Editing) => void;
  onClose: () => void;
};

export function CanonicalEditor(props: Props) {
  const { userId, sessionId, run, editing, original, latestBase, nameOf, save, onClose } = props;
  const { edits } = editing;
  const doc = applyEdits(run.report, edits);
  const isPending = save.isPending;
  // 고치는 동안 다른 탭이나 기기에서 저장하거나 확정했다.
  const isConflicted = !isPending && editing.base !== latestBase;
  const isValid = isValidEdits(edits);

  const unsaved = isConflicted || !isSameEdits(trimEdits(edits), original);
  useEffect(() => {
    writeEditing(userId, sessionId, unsaved ? editing : null);
  }, [userId, sessionId, unsaved, editing]);
  useUnsavedWarning(unsaved, () => writeEditing(userId, sessionId, null));

  // 고치기 버튼이 사라졌으므로 키보드 포커스를 편집 화면으로 옮긴다.
  const titleRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => titleRef.current?.focus({ preventScroll: true }), []);

  const change = (next: Edits) => props.onChange({ ...editing, edits: next });

  function submit(input: Pick<SaveInput, "confirm">) {
    // 바뀌었다고 알린 상태에서 눌렀다면 지금 저장된 판을 기준으로 저장한다.
    save.mutate(
      { run, edits: trimEdits(edits), base: latestBase, ...input },
      {
        onSuccess: () => {
          writeEditing(userId, sessionId, null);
          onClose();
        },
      },
    );
  }

  async function handleConfirm() {
    const confirmed = await confirm({
      title: "이 내용으로 확정할까요?",
      body: "확정한 판은 고치거나 지울 수 없어요. 나중에 고치면 새 판이 만들어져요.",
      confirmLabel: "확정하기",
    });
    if (confirmed) submit({ confirm: true });
  }

  async function handleCancel() {
    const confirmed =
      !unsaved ||
      (await confirm({
        title: "고친 내용을 버릴까요?",
        body: "마지막으로 저장한 정본은 그대로 남아요.",
        confirmLabel: "버리기",
        cancelLabel: "계속 고치기",
      }));
    if (!confirmed) return;
    writeEditing(userId, sessionId, null);
    save.reset();
    onClose();
  }

  const renderStatement = (statement: DocStatement, label: string) => {
    const { key, text, original: before, isRemoved } = statement;
    const id = `original-${key}`;
    return (
      <li key={key} className={styles.editItem}>
        {isRemoved ? (
          <p id={id} className={styles.removed}>
            {text}
          </p>
        ) : (
          <>
            <TextInput
              label={label}
              value={text}
              isRequired
              isReadOnly={isPending}
              onChange={(value) => change(setText(edits, statement, value))}
            />
            <p id={id} hidden={text === before} className={styles.mark}>
              AI가 쓴 문장: {before}
            </p>
          </>
        )}
        <div className={styles.editActions}>
          <Sources statement={statement} nameOf={nameOf} describedBy={id} />
          <div className={styles.toolbar}>
            {!isRemoved && text !== before && (
              <Button
                variant="quiet"
                isDisabled={isPending}
                onPress={() => change(setText(edits, statement, before))}
              >
                원래 문장으로
              </Button>
            )}
            <Button
              variant="quiet"
              isDisabled={isPending}
              aria-describedby={id}
              onPress={() => change(setRemoved(edits, key, !isRemoved))}
            >
              {isRemoved ? "다시 넣기" : "빼기"}
            </Button>
          </div>
        </div>
      </li>
    );
  };

  return (
    <>
      <p ref={titleRef} tabIndex={-1} className={list.empty}>
        문장을 고치거나 뺄 수 있어요. 출처와 원문은 바꿀 수 없어요.
      </p>

      {doc.topics.length > 0 && (
        <Section title="정리한 내용">
          {doc.topics.map(({ title, statements }) => (
            <article key={title} className={styles.card}>
              <h3>{title}</h3>
              <ul className={styles.editList}>
                {statements.map((s, index) => renderStatement(s, `문장 ${index + 1}`))}
              </ul>
            </article>
          ))}
        </Section>
      )}

      {doc.issues.length > 0 && (
        <Section title="설명이 갈리는 내용">
          {doc.issues.map(({ key, title, positions, conclusion }) => (
            <article key={key} className={styles.card}>
              <h3>{title}</h3>
              <ul className={styles.editList}>
                {positions.map((s, index) => renderStatement(s, `입장 ${index + 1}`))}
              </ul>
              <TextInput
                label="팀의 결론 (선택)"
                value={conclusion}
                isReadOnly={isPending}
                placeholder="함께 확인한 결과를 적어 주세요."
                onChange={(value) => change(setConclusion(edits, key, value))}
              />
            </article>
          ))}
        </Section>
      )}

      {doc.questions.length > 0 && (
        <Section title="다음에 확인할 질문">
          <div className={styles.card}>
            <ul className={styles.editList}>
              {doc.questions.map((s, index) => renderStatement(s, `질문 ${index + 1}`))}
            </ul>
          </div>
        </Section>
      )}

      <div className={styles.saveBar}>
        {isConflicted && (
          <p role="alert">
            고치는 동안 다른 탭이나 기기에서 정본이 바뀌었어요. 저장하면 그쪽에서 저장한 초안은
            사라져요. 확정한 판은 그대로 남아요.
          </p>
        )}
        {save.isError && !isConflicted && (
          <ErrorNotice error={save.error}>
            저장하지 못했어요. 고친 내용은 그대로 있으니 다시 시도해 주세요.
          </ErrorNotice>
        )}
        <div className={styles.toolbar}>
          <Button
            variant="primary"
            isPending={isPending}
            isDisabled={!isValid || !unsaved}
            onPress={() => submit({ confirm: false })}
          >
            {isConflicted ? "이 내용으로 덮어쓰기" : "초안 저장"}
          </Button>
          <Button isDisabled={!isValid || isPending || isConflicted} onPress={handleConfirm}>
            확정하기
          </Button>
          <Button variant="quiet" isDisabled={isPending} onPress={handleCancel}>
            취소
          </Button>
        </div>
      </div>
    </>
  );
}
