import type { UserIdentity } from "@supabase/auth-js";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Radio, RadioGroup } from "react-aria-components/RadioGroup";
import { useLocation } from "react-router";
import type { LoginProvider } from "@/features/auth/api";
import {
  emailAfterUnlink,
  getIdentities,
  linkProvider,
  PROVIDER_LABELS,
  unlinkProvider,
} from "@/features/auth/identities";
import { endLinkFlow, type LinkResult, startLinkFlow } from "@/features/auth/link-flow";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { useSession } from "@/features/auth/use-session";
import { type Theme, useTheme } from "@/shared/lib/theme";
import { Button } from "@/shared/ui/button";
import { confirm } from "@/shared/ui/confirm";
import { ErrorNotice, Loading } from "@/shared/ui/feedback";
import list from "@/shared/ui/list.module.scss";
import { Page, Section } from "@/shared/ui/page";
import styles from "./settings.module.scss";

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

const THEMES: { value: Theme; label: string }[] = [
  { value: "system", label: "기기 설정" },
  { value: "light", label: "라이트" },
  { value: "dark", label: "다크" },
];

function ThemeSetting() {
  const { theme, setTheme } = useTheme();
  return (
    <RadioGroup
      aria-label="화면 모드"
      orientation="horizontal"
      value={theme}
      onChange={(value) => setTheme(value as Theme)}
      className={styles.themes ?? ""}
    >
      {THEMES.map(({ value, label }) => (
        <Radio key={value} value={value} className={styles.theme ?? ""}>
          {label}
        </Radio>
      ))}
    </RadioGroup>
  );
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

  async function handleUnlink(provider: LoginProvider, identity: UserIdentity, nextEmail: string) {
    const confirmed = await confirm({
      title: `${PROVIDER_LABELS[provider]} 연결을 해제할까요?`,
      body: nextEmail === currentEmail ? undefined : `계정 이메일이 ${nextEmail}(으)로 바뀌어요.`,
      confirmLabel: "해제",
    });
    if (!confirmed) return;
    link.reset();
    unlink.mutate(identity);
  }

  return (
    <Page title="설정" back={{ to: "/teams", label: "내 팀" }}>
      <Section title="화면 모드">
        <ThemeSetting />
      </Section>

      <Section title="로그인 수단">
        <p>연결해 두면 어느 쪽으로 로그인해도 같은 계정을 써요.</p>
        {linkResult && link.isIdle && unlink.isIdle && (
          <p role="status" className={styles.status}>
            {linkMessage(linkResult)}
          </p>
        )}
        {actionError && (
          <ErrorNotice error={actionError}>
            {link.isError ? "연결을 시작하지 못했어요." : "연결을 해제하지 못했어요."} 다시 시도해
            주세요.
          </ErrorNotice>
        )}
        {identities.isPending && <Loading />}
        {identities.isLoadingError && (
          <ErrorNotice error={identities.error} onRetry={() => identities.refetch()}>
            연결 상태를 불러오지 못했어요.
          </ErrorNotice>
        )}
        {identities.data && (
          <ul className={list.list}>
            {PROVIDERS.map((provider) => {
              const label = PROVIDER_LABELS[provider];
              const identity = identities.data.find((item) => item.provider === provider);
              const nextEmail =
                identity && emailAfterUnlink(identities.data, identity, currentEmail);
              return (
                <li key={provider} className={list.row}>
                  <div className={list.main}>
                    <p className={list.title}>{label}</p>
                    <p className={list.sub}>
                      {identity ? identity.identity_data?.email || "이메일 없음" : "연결되지 않음"}
                    </p>
                  </div>
                  {!identity && (
                    <Button
                      variant="raised"
                      isDisabled={busy}
                      onPress={() => handleLink(provider)}
                      aria-label={`${label} 연결`}
                    >
                      연결
                    </Button>
                  )}
                  {identity && nextEmail && (
                    <Button
                      variant="raised"
                      isDisabled={busy}
                      onPress={() => handleUnlink(provider, identity, nextEmail)}
                      aria-label={`${label} 연결 해제`}
                    >
                      해제
                    </Button>
                  )}
                  {identity && !nextEmail && (
                    <span className={styles.fixed}>
                      {identities.data.length > 1
                        ? "이메일 유지를 위해 필요"
                        : "유일한 로그인 수단"}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title="계정">
        <p>{currentEmail}</p>
        <div>
          <SignOutButton />
        </div>
      </Section>
    </Page>
  );
}
