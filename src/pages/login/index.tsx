import { useEffect, useState } from "react";
import { type LoginProvider, signInWithProvider } from "@/features/auth/api";
import { getPendingInvite } from "@/features/teams/invite-flow";
import { PageShell } from "@/shared/ui/page-shell";

const PROVIDERS: { id: LoginProvider; label: string; className: string }[] = [
  {
    id: "google",
    label: "Google로 로그인",
    className: "border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50",
  },
  {
    id: "kakao",
    label: "카카오 로그인",
    className: "bg-[#FEE500] text-black/85 hover:brightness-95",
  },
];

export function LoginPage() {
  const [pending, setPending] = useState<LoginProvider | null>(null);
  const [failed, setFailed] = useState(false);

  // 로그인 화면에서 뒤로 가기로 돌아오면(bfcache) 버튼을 다시 누를 수 있게 한다.
  useEffect(() => {
    const reset = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(null);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  async function handleSignIn(provider: LoginProvider) {
    setPending(provider);
    setFailed(false);
    try {
      await signInWithProvider(provider);
    } catch {
      setPending(null);
      setFailed(true);
    }
  }

  return (
    <PageShell title="Synctudy">
      <p className="text-zinc-600 dark:text-zinc-400">
        각자 정리한 스터디 노트를 모아, 서로 다르게 이해한 점과 출처가 남는 팀 정본을 만들어 줍니다.
      </p>
      {getPendingInvite() && (
        <p className="font-medium">로그인하면 초대받은 팀을 확인할 수 있어요.</p>
      )}
      <div className="flex max-w-sm flex-col gap-3">
        {PROVIDERS.map(({ id, label, className }) => (
          <button
            key={id}
            type="button"
            disabled={pending !== null}
            onClick={() => handleSignIn(id)}
            className={`h-12 cursor-pointer rounded-xl px-4 font-medium disabled:cursor-default disabled:opacity-60 ${className}`}
          >
            {pending === id ? "이동 중…" : label}
          </button>
        ))}
        {failed && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.
          </p>
        )}
      </div>
    </PageShell>
  );
}
