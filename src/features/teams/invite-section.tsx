import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { errorCode } from "@/shared/lib/error-code";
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

  function handleIssue() {
    if (activeUntil && !window.confirm("새 링크를 만들면 이전 링크는 쓸 수 없어요. 만들까요?")) {
      return;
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
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">초대 링크</h2>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {activeUntil
          ? `${dateFormat.format(activeUntil)}까지 링크를 받은 누구나 참여할 수 있어요.`
          : "링크는 7일 동안 여러 명이 쓸 수 있어요."}
      </p>
      {url && (
        <div className="flex gap-2">
          <input
            readOnly
            value={url}
            aria-label="초대 링크"
            onFocus={(event) => event.target.select()}
            className="h-10 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 text-sm dark:border-zinc-700"
          />
          <button
            type="button"
            onClick={() => handleCopy(url)}
            className="h-10 shrink-0 cursor-pointer rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
          >
            {copied ? "복사됨" : "복사"}
          </button>
        </div>
      )}
      {url && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          이 링크는 지금만 볼 수 있어요. 화면을 떠나기 전에 복사해 주세요.
        </p>
      )}
      <button
        type="button"
        disabled={issue.isPending || expiry.isPending}
        onClick={handleIssue}
        className="cursor-pointer self-start text-sm underline disabled:cursor-default disabled:opacity-60"
      >
        {activeUntil ? "새 링크 만들기" : "초대 링크 만들기"}
      </button>
      {issue.isError && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          링크를 만들지 못했어요. 다시 시도해 주세요. (오류 코드: {errorCode(issue.error)})
        </p>
      )}
    </section>
  );
}
