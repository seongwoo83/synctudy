import { ProviderButton } from "@/features/auth/provider-button";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { useSignIn } from "@/features/auth/use-sign-in";
import { ErrorNotice } from "@/shared/ui/feedback";
import { Page } from "@/shared/ui/page";
import login from "../login/login.module.scss";

// TODO(auth): 이메일 인증(updateUser)을 추가한다. 커스텀 SMTP가 먼저 필요하다.
// 카카오에서 이메일에 동의하고 다시 로그인해도 기존 사용자의 이메일은 채워지지 않는다.
export function OnboardingPage() {
  const { pending, failed, signIn } = useSignIn();

  return (
    <Page title="이메일이 필요해요">
      <p>
        지금 로그인한 계정에는 인증된 이메일이 없어요. Google 계정으로 로그인하면 바로 시작할 수
        있어요.
      </p>
      <div className={login.buttons}>
        <ProviderButton
          provider="google"
          isPending={pending === "google"}
          isDisabled={pending !== null}
          onPress={() => signIn("google")}
        />
        <SignOutButton />
        {failed && (
          <ErrorNotice>로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.</ErrorNotice>
        )}
      </div>
    </Page>
  );
}
