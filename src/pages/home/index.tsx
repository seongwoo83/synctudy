import { useState } from "react";
import { Link } from "react-router";
import { signOut } from "@/features/auth/api";
import { useSession } from "@/features/auth/use-session";
import { PageShell } from "@/shared/ui/page-shell";

export function HomePage() {
  const session = useSession();
  const [signOutFailed, setSignOutFailed] = useState(false);

  async function handleSignOut() {
    setSignOutFailed(false);
    try {
      await signOut();
    } catch {
      setSignOutFailed(true);
    }
  }

  return (
    <PageShell title="Synctudy">
      <p className="text-zinc-600 dark:text-zinc-400">
        각자 정리한 스터디 노트를 모아, 서로 다르게 이해한 점과 출처가 남는 팀 정본을 만들어 줍니다.
      </p>
      {session === null && (
        <Link to="/login" className="text-sm underline">
          로그인
        </Link>
      )}
      {session && (
        <div className="flex items-center gap-4 text-sm">
          {/* 카카오 계정은 이메일이 없을 수 있다. */}
          <span>{session.user.email || "이메일 없는 계정"}</span>
          <button type="button" onClick={handleSignOut} className="cursor-pointer underline">
            로그아웃
          </button>
        </div>
      )}
      {signOutFailed && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          로그아웃하지 못했어요. 다시 시도해 주세요.
        </p>
      )}
    </PageShell>
  );
}
