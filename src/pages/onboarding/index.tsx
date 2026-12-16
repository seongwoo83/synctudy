import { PageShell } from "@/shared/ui/page-shell";

// TODO(auth): 인증된 이메일 확인 (카카오에서 이메일이 없으면 이메일 인증), 중복 이메일 안내
export function OnboardingPage() {
  return <PageShell title="시작하기" />;
}
