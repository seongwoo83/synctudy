import { createBrowserRouter } from "react-router";
import { guestLoader, memberLoader, onboardingLoader } from "@/features/auth/guards";
import { inviteLoader } from "@/features/teams/invite-loader";
import { AuthCallbackPage } from "@/pages/auth-callback";
import { HomePage } from "@/pages/home";
import { InvitePage } from "@/pages/invite";
import { LoginPage } from "@/pages/login";
import { NotFoundPage } from "@/pages/not-found";
import { OnboardingPage } from "@/pages/onboarding";
import { SessionPage } from "@/pages/session";
import { AccountsSettingsPage } from "@/pages/settings-accounts";
import { TeamPage } from "@/pages/team";
import { RootError, RootFallback, RootLayout } from "./root-layout";

export const router = createBrowserRouter([
  {
    Component: RootLayout,
    HydrateFallback: RootFallback,
    ErrorBoundary: RootError,
    children: [
      {
        loader: memberLoader,
        children: [
          { path: "/", Component: HomePage },
          { path: "/teams/:teamId", Component: TeamPage },
          { path: "/teams/:teamId/sessions/:sessionId", Component: SessionPage },
          { path: "/settings/accounts", Component: AccountsSettingsPage },
        ],
      },
      { path: "/invite", loader: inviteLoader, Component: InvitePage },
      { path: "/onboarding", loader: onboardingLoader, Component: OnboardingPage },
      { path: "/login", loader: guestLoader, Component: LoginPage },
      { path: "/auth/callback", Component: AuthCallbackPage },
      { path: "*", Component: NotFoundPage },
    ],
  },
]);
