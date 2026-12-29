import { createBrowserRouter, type LoaderFunctionArgs } from "react-router";
import { guestLoader, memberLoader, onboardingLoader } from "@/features/auth/guards";
import { versionsQuery } from "@/features/canonical/api";
import { canonicalQuery, latestRunQuery, reportQuery } from "@/features/reports/api";
import {
  sessionQuery,
  sessionsQuery,
  submissionsQuery,
  submittersQuery,
} from "@/features/sessions/api";
import { membersQuery, teamQuery, teamsQuery } from "@/features/teams/api";
import { inviteLoader } from "@/features/teams/invite-loader";
import { HomePage } from "@/pages/home";
import { LandingPage } from "@/pages/landing";
import { LoginPage } from "@/pages/login";
import { queryClient } from "@/shared/api/query-client";
import { loadMarkdown } from "@/shared/ui/lazy-markdown";
import { pages } from "./pages";
import { RootError, RootFallback, RootLayout } from "./root-layout";

/**
 * 접근 권한을 확인한 뒤 화면 코드와 데이터를 동시에 받기 시작한다.
 * 데이터를 기다리지는 않으므로 화면이 먼저 뜬다. 실패는 각 화면의 useQuery가 처리한다.
 */
function memberPage(prefetch: (params: Record<string, string>) => void) {
  return async ({ params }: LoaderFunctionArgs) => {
    const redirected = await memberLoader();
    if (!redirected) prefetch(params as Record<string, string>);
    return redirected;
  };
}

const homeLoader = memberPage(() => {
  void queryClient.prefetchQuery(teamsQuery);
});

const teamLoader = memberPage(({ teamId = "" }) => {
  void queryClient.prefetchQuery(teamQuery(teamId));
  void queryClient.prefetchQuery(membersQuery(teamId));
  void queryClient.prefetchQuery(sessionsQuery(teamId));
  void queryClient.prefetchQuery(submittersQuery(teamId));
});

const sessionLoader = memberPage(({ teamId = "", sessionId = "" }) => {
  void loadMarkdown().catch(() => {});
  void queryClient.prefetchQuery(teamQuery(teamId));
  void queryClient.prefetchQuery(membersQuery(teamId));
  void queryClient.prefetchQuery(sessionQuery(teamId, sessionId));
  void queryClient.prefetchQuery(submissionsQuery(teamId, sessionId));
  void queryClient.prefetchQuery(latestRunQuery(teamId, sessionId, "report"));
  void queryClient.prefetchQuery(latestRunQuery(teamId, sessionId, "canonical"));
  void queryClient.prefetchQuery(reportQuery(teamId, sessionId));
  void queryClient.prefetchQuery(canonicalQuery(teamId, sessionId));
  void queryClient.prefetchQuery(versionsQuery(teamId, sessionId));
});

export const router = createBrowserRouter([
  {
    Component: RootLayout,
    HydrateFallback: RootFallback,
    ErrorBoundary: RootError,
    children: [
      // 가장 먼저 여는 화면(메인, 내 팀, 로그인)은 코드를 한 번 더 요청하지 않도록 첫 묶음에 넣는다.
      // 메인은 누구나 보므로 로그인 확인을 기다리지 않는다.
      { path: "/", Component: LandingPage },
      { path: "/guide", lazy: pages.guide },
      { path: "/teams", loader: homeLoader, Component: HomePage },
      { path: "/teams/:teamId", loader: teamLoader, lazy: pages.team },
      { path: "/teams/:teamId/sessions/:sessionId", loader: sessionLoader, lazy: pages.session },
      {
        path: "/teams/:teamId/sessions/:sessionId/report",
        loader: sessionLoader,
        lazy: pages.report,
      },
      {
        path: "/teams/:teamId/sessions/:sessionId/canonical",
        loader: sessionLoader,
        lazy: pages.canonical,
      },
      { path: "/settings/accounts", loader: memberLoader, lazy: pages.settings },
      { path: "/invite", loader: inviteLoader, lazy: pages.invite },
      { path: "/onboarding", loader: onboardingLoader, lazy: pages.onboarding },
      { path: "/login", loader: guestLoader, Component: LoginPage },
      { path: "/auth/callback", lazy: pages.authCallback },
      { path: "*", lazy: pages.notFound },
    ],
  },
]);
