import { isAuthError, type UserIdentity } from "@supabase/supabase-js";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "react-router";
import type { LoginProvider } from "@/features/auth/api";
import {
  emailAfterUnlink,
  getIdentities,
  linkProvider,
  PROVIDER_LABELS,
  unlinkProvider,
} from "@/features/auth/identities";
import { endLinkFlow, type LinkResult, startLinkFlow } from "@/features/auth/link-flow";
import { useSession } from "@/features/auth/use-session";
import { PageShell } from "@/shared/ui/page-shell";

const PROVIDERS: LoginProvider[] = ["google", "kakao"];

function linkMessage({ provider, status }: LinkResult): string {
  const label = PROVIDER_LABELS[provider];
  switch (status) {
    case "linked":
      return `${label} 계정을 연결했어요.`;
    case "cancelled":
      return `${label} 계정 연결을 취소했어요.`;
    case "taken":
      return `이 ${label} 계정은 이미 가입되어 있어 연결할 수 없어요. 다른 ${label} 계정으로 시도해 주세요.`;
    case "failed":
      return `${label} 계정을 연결하지 못했어요. 다시 시도해 주세요.`;
  }
}

/** 원인을 찾을 수 있도록 메시지 대신 오류 코드만 보여준다. */
function errorCode(error: Error): string {
  return (isAuthError(error) && error.code) || error.name;
}

export function AccountsSettingsPage() {
  const session = useSession();
  const queryClient = useQueryClient();
  const { state } = useLocation();
  const linkResult: LinkResult | undefined = state?.linkResult;

  const identities = useQuery({
    queryKey: ["auth", "identities", session?.user.id],
    queryFn: getIdentities,
    enabled: Boolean(session),
  });
  const link = useMutation({
    mutationFn: (provider: LoginProvider) => {
      startLinkFlow(provider);
      return linkProvider(provider);
    },
    onError: endLinkFlow,
  });
  const unlink = useMutation({
    mutationFn: unlinkProvider,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["auth", "identities"] }),
  });

  const currentEmail = session?.user.email;
  const actionError = link.error ?? unlink.error;
  const busy = link.isPending || unlink.isPending;

  function handleLink(provider: LoginProvider) {
    unlink.reset();
    link.mutate(provider);
  }

  function handleUnlink(provider: LoginProvider, identity: UserIdentity, nextEmail: string) {
    const message = [`${PROVIDER_LABELS[provider]} 연결을 해제할까요?`];
    if (nextEmail !== currentEmail) message.push(`계정 이메일이 ${nextEmail}(으)로 바뀝니다.`);
    if (!window.confirm(message.join("\n"))) return;
    link.reset();
    unlink.mutate(identity);
  }

  return (
    <PageShell title="계정 연결">
      <p className="text-zinc-600 dark:text-zinc-400">
        로그인 수단을 연결하면 어느 쪽으로 로그인해도 같은 계정을 사용합니다.
      </p>

      {linkResult && link.isIdle && unlink.isIdle && (
        <p role="status" className="text-sm font-medium">
          {linkMessage(linkResult)}
        </p>
      )}
      {actionError && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {link.isError ? "연결을 시작하지 못했어요." : "연결을 해제하지 못했어요."} 다시 시도해
          주세요. (오류 코드: {errorCode(actionError)})
        </p>
      )}

      {identities.isPending && <p className="text-sm">불러오는 중…</p>}
      {identities.isError && (
        <div role="alert" className="flex items-center gap-3 text-sm">
          <span>연결 상태를 불러오지 못했어요.</span>
          <button
            type="button"
            onClick={() => identities.refetch()}
            className="cursor-pointer underline"
          >
            다시 시도
          </button>
        </div>
      )}
      {identities.data && (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {PROVIDERS.map((provider) => {
            const label = PROVIDER_LABELS[provider];
            const identity = identities.data.find((item) => item.provider === provider);
            const nextEmail = identity && emailAfterUnlink(identities.data, identity, currentEmail);
            return (
              <li key={provider} className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="font-medium">{label}</p>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    {identity ? identity.identity_data?.email || "이메일 없음" : "연결되지 않음"}
                  </p>
                </div>
                {!identity && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleLink(provider)}
                    aria-label={`${label} 연결`}
                    className="cursor-pointer text-sm underline disabled:cursor-default disabled:opacity-60"
                  >
                    연결
                  </button>
                )}
                {identity && nextEmail && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleUnlink(provider, identity, nextEmail)}
                    aria-label={`${label} 연결 해제`}
                    className="cursor-pointer text-sm underline disabled:cursor-default disabled:opacity-60"
                  >
                    해제
                  </button>
                )}
                {identity && !nextEmail && (
                  <span className="text-sm text-zinc-600 dark:text-zinc-400">
                    {identities.data.length > 1 ? "이메일 유지를 위해 필요" : "유일한 로그인 수단"}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Link to="/" className="self-start text-sm underline">
        홈으로
      </Link>
    </PageShell>
  );
}
