import { createBrowserRouter } from "react-router";
import { AuthCallbackPage } from "@/pages/auth-callback";
import { HomePage } from "@/pages/home";
import { LoginPage } from "@/pages/login";
import { NotFoundPage } from "@/pages/not-found";
import { OnboardingPage } from "@/pages/onboarding";
import { AccountsSettingsPage } from "@/pages/settings-accounts";

// TODO(auth): 로그인·온보딩 완료 여부에 따른 접근 제어 loader 추가
export const router = createBrowserRouter([
  { path: "/", Component: HomePage },
  { path: "/login", Component: LoginPage },
  { path: "/auth/callback", Component: AuthCallbackPage },
  { path: "/onboarding", Component: OnboardingPage },
  { path: "/settings/accounts", Component: AccountsSettingsPage },
  { path: "*", Component: NotFoundPage },
]);
