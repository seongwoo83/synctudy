import { Link } from "react-router";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { useSession } from "@/features/auth/use-session";
import { PageShell } from "@/shared/ui/page-shell";

export function HomePage() {
  const session = useSession();

  return (
    <PageShell title="Synctudy">
      <p className="text-zinc-600 dark:text-zinc-400">
        각자 정리한 스터디 노트를 모아, 서로 다르게 이해한 점과 출처가 남는 팀 정본을 만들어 줍니다.
      </p>
      <div className="flex items-center gap-4">
        <span className="text-sm">{session?.user.email}</span>
        <Link to="/settings/accounts" className="text-sm underline">
          계정 연결
        </Link>
        <SignOutButton />
      </div>
    </PageShell>
  );
}
