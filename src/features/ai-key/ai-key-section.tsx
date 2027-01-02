import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Form } from "react-aria-components/Form";
import { useLocation } from "react-router";
import { ServerError } from "@/shared/api/server";
import { Button } from "@/shared/ui/button";
import { confirm } from "@/shared/ui/confirm";
import { ErrorNotice } from "@/shared/ui/feedback";
import { Section } from "@/shared/ui/page";
import { TextField } from "@/shared/ui/text-field";
import styles from "./ai-key.module.scss";
import { aiAccessQuery, deleteAiKey, saveAiKey } from "./api";

const REASONS: Record<string, string> = {
  not_signed_in: "로그인이 만료됐어요. 다시 로그인해 주세요.",
  not_allowed: "운영자만 등록할 수 있어요.",
  key_format: "API 키 모양이 아니에요. sk-ant-로 시작하는 키를 그대로 붙여넣어 주세요.",
  ai_key_invalid: "쓸 수 없는 키예요. 지워졌거나 만료된 키가 아닌지 확인해 주세요.",
  ai_credit: "이 키의 계정에 크레딧이 없거나 지출 한도에 닿았어요.",
  key_model: "이 키로는 필요한 AI 모델을 쓸 수 없어요. 다른 키를 등록해 주세요.",
  key_check_failed: "Anthropic에 키를 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
};

/** 운영자에게만 보여준다. */
export function AiKeySection({ teamId }: { teamId: string }) {
  const queryClient = useQueryClient();
  const { hash } = useLocation();
  const isLinked = hash === "#ai-key";
  const [editing, setEditing] = useState(isLinked);
  const sectionRef = useRef<HTMLDivElement>(null);
  const query = aiAccessQuery(teamId);
  const access = useQuery(query);
  const refresh = () => queryClient.invalidateQueries({ queryKey: query.queryKey });

  const save = useMutation({
    mutationFn: (key: string) => saveAiKey(teamId, key),
    // 키가 메모리에 남지 않게 한다.
    gcTime: 0,
    onSuccess: async () => {
      await refresh();
      close();
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteAiKey(teamId),
    onSuccess: async () => {
      await refresh();
      focusFirstButton();
    },
  });

  // "등록하러 가기"로 왔으면 입력칸까지 데려간다. 화면이 바뀔 때 제목으로 가는 포커스보다 늦게 옮긴다.
  const isReady = Boolean(access.data);
  useEffect(() => {
    if (!isLinked || !isReady) return;
    const timer = setTimeout(() => {
      sectionRef.current?.scrollIntoView({ block: "center" });
      sectionRef.current?.querySelector("input")?.focus({ preventScroll: true });
    });
    return () => clearTimeout(timer);
  }, [isLinked, isReady]);

  /** 누른 버튼이 사라지면 포커스를 남아 있는 첫 버튼으로 옮긴다. */
  function focusFirstButton() {
    setTimeout(() => sectionRef.current?.querySelector("button")?.focus());
  }

  function close() {
    save.reset();
    setEditing(false);
    focusFirstButton();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    save.mutate(String(new FormData(event.currentTarget).get("key")));
  }

  async function handleRemove() {
    const confirmed = await confirm({
      title: "API 키를 지울까요?",
      body: "이미 만든 리포트와 정본은 그대로 남아요. Anthropic에 있는 키는 지워지지 않아요.",
      confirmLabel: "지우기",
    });
    if (confirmed) remove.mutate();
  }

  if (access.isLoadingError) {
    return (
      <Section title="AI 사용">
        <ErrorNotice error={access.error} onRetry={() => access.refetch()}>
          AI 사용 상태를 불러오지 못했어요.
        </ErrorNotice>
      </Section>
    );
  }
  if (!access.data) return null;
  const { keyHint, freeLeft } = access.data;

  function status(): string {
    if (keyHint) {
      return `끝자리가 ${keyHint}인 API 키를 쓰고 있어요. 이 팀의 리포트와 정본 비용은 이 키의 계정에서 나가요.`;
    }
    if (freeLeft > 0) {
      return `리포트와 정본을 무료로 ${freeLeft}번 더 만들 수 있어요. 다 쓰면 내 Anthropic API 키를 등록해 계속 만들 수 있어요.`;
    }
    return "무료로 만들 수 있는 횟수를 모두 썼어요. 내 Anthropic API 키를 등록하면 계속 만들 수 있어요.";
  }

  return (
    <div ref={sectionRef}>
      <Section title="AI 사용">
        <p role="status">{status()}</p>
        {editing ? (
          <Form onSubmit={handleSubmit} className={styles.form ?? ""}>
            <TextField
              label="Anthropic API 키"
              name="key"
              type="password"
              placeholder="sk-ant-..."
              autoComplete="off"
              spellCheck="false"
              isRequired
              autoFocus={!isLinked}
              validate={(value) => (value.trim() ? null : "API 키를 입력해 주세요.")}
            />
            <ul className={styles.notes}>
              <li>
                <a
                  href="https://platform.claude.com/settings/keys"
                  target="_blank"
                  rel="noreferrer"
                  className={styles.link}
                >
                  Anthropic Console에서 키 만들기 (새 탭)
                </a>
              </li>
              {freeLeft > 0 && !keyHint && (
                <li>
                  등록하면 무료 횟수가 남아 있어도 바로 이 키로 만들고, 비용도 이 키의 계정에서
                  나가요.
                </li>
              )}
              <li>이 서비스에서만 쓸 키를 새로 만들고, 월 지출 한도를 정해 두세요.</li>
              <li>키는 암호화해 저장하고, 등록한 뒤에는 끝 4자리만 보여줘요.</li>
            </ul>
            {save.error && (
              <ErrorNotice>
                {REASONS[save.error instanceof ServerError ? save.error.code : ""] ??
                  "등록하지 못했어요. 다시 시도해 주세요."}
              </ErrorNotice>
            )}
            <div className={styles.actions}>
              <Button type="submit" variant="primary" isPending={save.isPending}>
                등록
              </Button>
              <Button isDisabled={save.isPending} onPress={close}>
                취소
              </Button>
            </div>
          </Form>
        ) : (
          <div className={styles.actions}>
            <Button
              variant={keyHint || freeLeft > 0 ? "secondary" : "primary"}
              isDisabled={remove.isPending}
              onPress={() => setEditing(true)}
            >
              {keyHint ? "키 바꾸기" : "API 키 등록"}
            </Button>
            {keyHint && (
              <Button variant="quiet" isDisabled={remove.isPending} onPress={handleRemove}>
                지우기
              </Button>
            )}
          </div>
        )}
        {remove.isError && (
          <ErrorNotice error={remove.error}>지우지 못했어요. 다시 시도해 주세요.</ErrorNotice>
        )}
      </Section>
    </div>
  );
}
