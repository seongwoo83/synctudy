import { PageShell } from "@/shared/ui/page-shell";

export function HomePage() {
  return (
    <PageShell title="Synctudy">
      <p className="text-zinc-600 dark:text-zinc-400">
        각자 정리한 스터디 노트를 모아, 서로 다르게 이해한 점과 출처가 남는 팀 정본을 만들어 줍니다.
      </p>
    </PageShell>
  );
}
