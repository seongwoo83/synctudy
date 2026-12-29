import { loadConfirmDialog } from "@/shared/ui/confirm";
import { loadMarkdown } from "@/shared/ui/lazy-markdown";

/** 화면마다 코드를 나눠, 지금 여는 화면의 코드만 먼저 받는다. (메인, 내 팀, 로그인은 router.tsx에서 바로 불러온다) */
export const pages = {
  guide: async () => ({ Component: (await import("@/pages/guide")).GuidePage }),
  team: async () => ({ Component: (await import("@/pages/team")).TeamPage }),
  session: async () => ({ Component: (await import("@/pages/session")).SessionPage }),
  report: async () => ({ Component: (await import("@/pages/report")).ReportPage }),
  canonical: async () => ({ Component: (await import("@/pages/canonical")).CanonicalPage }),
  settings: async () => ({
    Component: (await import("@/pages/settings-accounts")).AccountsSettingsPage,
  }),
  invite: async () => ({ Component: (await import("@/pages/invite")).InvitePage }),
  onboarding: async () => ({ Component: (await import("@/pages/onboarding")).OnboardingPage }),
  authCallback: async () => ({
    Component: (await import("@/pages/auth-callback")).AuthCallbackPage,
  }),
  notFound: async () => ({ Component: (await import("@/pages/not-found")).NotFoundPage }),
};

/** 로그인한 사용자가 곧 쓸 화면을 미리 받아 두어 이동할 때 기다리지 않게 한다. */
export function preloadPages(): void {
  const jobs = [
    pages.team,
    pages.session,
    pages.report,
    pages.canonical,
    loadMarkdown,
    loadConfirmDialog,
    () => import("@/pages/home/create-team-dialog"),
    () => import("@/features/sessions/create-session-dialog"),
    pages.settings,
  ];
  // 미리 받기에 실패해도 실제로 필요할 때 다시 받는다.
  for (const job of jobs) job().catch(() => {});
}
