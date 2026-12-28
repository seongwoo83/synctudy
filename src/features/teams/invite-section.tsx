import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Input } from "react-aria-components/Input";
import { Button } from "@/shared/ui/button";
import { confirm } from "@/shared/ui/confirm";
import { ErrorNotice } from "@/shared/ui/feedback";
import field from "@/shared/ui/field.module.scss";
import { Section } from "@/shared/ui/page";
import { getInvitationExpiry, issueInvitation } from "./api";

const dateFormat = new Intl.DateTimeFormat("ko-KR", { dateStyle: "long", timeStyle: "short" });

/** 운영자에게만 보여준다. */
export function InviteSection({ teamId }: { teamId: string }) {
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const queryKey = ["teams", teamId, "invitation"];

  const expiry = useQuery({ queryKey, queryFn: () => getInvitationExpiry(teamId) });
  const issue = useMutation({
    mutationFn: () => issueInvitation(teamId),
    onSuccess: ({ expiresAt }) => queryClient.setQueryData(queryKey, expiresAt),
  });

  const activeUntil =
    expiry.data && new Date(expiry.data) > new Date() ? new Date(expiry.data) : null;
  // 멤버를 내보내면 링크가 무효가 되므로, 방금 만든 링크도 유효할 때만 보여준다.
  const url = activeUntil ? issue.data?.url : undefined;

  async function handleIssue() {
    if (activeUntil) {
      const confirmed = await confirm({
        title: "새 링크를 만들까요?",
        body: "이전 링크는 더 이상 쓸 수 없어요.",
        confirmLabel: "새로 만들기",
      });
      if (!confirmed) return;
    }
    setCopied(false);
    issue.mutate();
  }

  async function handleCopy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      // 권한이 없으면 입력창의 링크를 직접 복사할 수 있다.
      setCopied(false);
    }
  }

  return (
    <Section title="초대 링크">
      <p>
        {activeUntil
          ? `${dateFormat.format(activeUntil)}까지 링크를 받은 누구나 참여할 수 있어요.`
          : "링크는 7일 동안 여러 명이 쓸 수 있어요."}
      </p>
      {url && (
        <>
          <Input
            readOnly
            value={url}
            aria-label="초대 링크"
            onFocus={(event) => event.target.select()}
            className={field.input}
          />
          <Button variant="primary" onPress={() => handleCopy(url)}>
            <span aria-live="polite">{copied ? "복사했어요" : "링크 복사"}</span>
          </Button>
          <p>이 링크는 지금만 볼 수 있어요. 화면을 떠나기 전에 복사해 주세요.</p>
        </>
      )}
      <Button isPending={issue.isPending} isDisabled={expiry.isPending} onPress={handleIssue}>
        {activeUntil ? "새 링크 만들기" : "초대 링크 만들기"}
      </Button>
      {issue.isError && (
        <ErrorNotice error={issue.error}>링크를 만들지 못했어요. 다시 시도해 주세요.</ErrorNotice>
      )}
    </Section>
  );
}
