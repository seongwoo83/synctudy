import { useState } from "react";
import { signInWithProvider } from "@/features/auth/api";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { PageShell } from "@/shared/ui/page-shell";

// TODO(auth): 이메일 인증(updateUser)을 추가한다. 커스텀 SMTP가 먼저 필요하다.
// 카카오에서 이메일에 동의하고 다시 로그인해도 기존 사용자의 이메일은 채워지지 않는다.
export function OnboardingPage() {
  const [failed, setFailed] = useState(false);

  async function handleGoogle() {
    setFailed(false);
    try {
      await signInWithProvider("google");
    } catch {
      setFailed(true);
    }
  }

  return (
    <PageShell title="이메일이 필요해요">
      <p className="text-zinc-600 dark:text-zinc-400">
        지금 로그인한 계정에는 인증된 이메일이 없어요. Google 계정으로 로그인하면 바로 시작할 수
        있습니다.
      </p>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={handleGoogle}
          className="h-12 cursor-pointer rounded-xl border border-zinc-300 bg-white px-4 font-medium text-zinc-900 hover:bg-zinc-50"
        >
          Google로 로그인
        </button>
        <SignOutButton />
      </div>
      {failed && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.
        </p>
      )}
    </PageShell>
  );
}
