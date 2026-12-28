import { useEffect } from "react";
import { ProviderButton } from "@/features/auth/provider-button";
import { useSignIn } from "@/features/auth/use-sign-in";
import { getPendingInvite } from "@/features/teams/invite-flow";
import { ErrorNotice } from "@/shared/ui/feedback";
import styles from "./login.module.scss";

export function LoginPage() {
  const { pending, failed, signIn } = useSignIn();

  useEffect(() => {
    document.title = "로그인 · Synctudy";
  }, []);

  return (
    <main className={styles.main}>
      <div className={styles.intro}>
        <h1 tabIndex={-1}>스터디 정리를 한곳에</h1>
        <p>각자 정리한 노트를 회차마다 모으고, 서로 어떻게 이해했는지 비교해 보세요.</p>
      </div>
      {getPendingInvite() && (
        <p className={styles.invited}>로그인하면 초대받은 팀을 확인할 수 있어요.</p>
      )}
      <div className={styles.buttons}>
        {(["kakao", "google"] as const).map((provider) => (
          <ProviderButton
            key={provider}
            provider={provider}
            isPending={pending === provider}
            isDisabled={pending !== null}
            onPress={() => signIn(provider)}
          />
        ))}
        {failed && (
          <ErrorNotice>로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.</ErrorNotice>
        )}
      </div>
    </main>
  );
}
