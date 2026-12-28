import { createBrowserRouter } from "react-router";
import { guestLoader, memberLoader, onboardingLoader } from "@/features/auth/guards";
import { AuthCallbackPage } from "@/pages/auth-callback";
import { HomePage } from "@/pages/home";
import { LoginPage } from "@/pages/login";
import { NotFoundPage } from "@/pages/not-found";
import { OnboardingPage } from "@/pages/onboarding";
import { AccountsSettingsPage } from "@/pages/settings-accounts";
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
          { path: "/settings/accounts", Component: AccountsSettingsPage },
        ],
      },
      { path: "/onboarding", loader: onboardingLoader, Component: OnboardingPage },
      { path: "/login", loader: guestLoader, Component: LoginPage },
      { path: "/auth/callback", Component: AuthCallbackPage },
      { path: "*", Component: NotFoundPage },
    ],
  },
]);
