import { useEffect, useRef } from "react";
import { Link, Outlet, ScrollRestoration, useLocation, useRevalidator } from "react-router";
import { hasVerifiedEmail } from "@/features/auth/guards";
import { useSession, watchSession } from "@/features/auth/use-session";
import { queryClient } from "@/shared/api/query-client";
import { useIsDark, useTheme } from "@/shared/lib/theme";
import { whenIdle } from "@/shared/lib/when-idle";
import { Button, ButtonLink } from "@/shared/ui/button";
import { ConfirmHost, dismissConfirm } from "@/shared/ui/confirm";
import { ErrorNotice, Loading } from "@/shared/ui/feedback";
import { MoonIcon, SunIcon } from "@/shared/ui/icons";
import { Page } from "@/shared/ui/page";
import { preloadPages } from "./pages";
import styles from "./root-layout.module.scss";

/** 앱 아이콘(public/favicon.svg)의 무늬: 여러 노트가 하나로 모인다. */
function Mark() {
  return (
    <svg viewBox="100 120 330 272" width="26" height="22" aria-hidden="true">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="36"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M118 146H174C246 146 236 256 308 256" />
        <path d="M118 256H308" />
        <path d="M118 366H174C246 366 236 256 308 256" />
      </g>
      <circle cx="364" cy="256" r="52" fill="var(--accent)" />
    </svg>
  );
}

function ThemeButton() {
  const isDark = useIsDark();
  const setTheme = useTheme((state) => state.setTheme);
  return (
    <Button
      variant="quiet"
      iconOnly
      aria-label={isDark ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기"}
      onPress={() => setTheme(isDark ? "light" : "dark")}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </Button>
  );
}

function Header({ isMember, canSignIn }: { isMember: boolean; canSignIn?: boolean }) {
  return (
    <header className={styles.header}>
      <Link to="/" className={styles.logo}>
        <Mark />
        Synctudy
      </Link>
      <div className={styles.actions}>
        {isMember && (
          <>
            <ButtonLink to="/teams" variant="quiet">
              내 팀
            </ButtonLink>
            <ButtonLink to="/settings/accounts" variant="quiet">
              설정
            </ButtonLink>
          </>
        )}
        {canSignIn && (
          <ButtonLink to="/login" variant="quiet">
            로그인
          </ButtonLink>
        )}
        <ThemeButton />
      </div>
    </header>
  );
}

export function RootLayout() {
  const { revalidate } = useRevalidator();
  const session = useSession();
  const isMember = Boolean(session && hasVerifiedEmail(session.user));

  // 로그아웃하거나 세션이 만료되면(다른 탭 포함) 받아 둔 데이터를 지우고 접근 권한을 다시 확인한다.
  useEffect(
    () =>
      watchSession(() => {
        queryClient.clear();
        void revalidate();
      }),
    [revalidate],
  );

  // 화면이 바뀌면 이전 화면의 확인창을 닫고, 스크린리더가 새 제목을 읽도록 포커스를 옮긴다.
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    dismissConfirm();
    document.querySelector("h1")?.focus({ preventScroll: true });
  }, [pathname]);

  useEffect(() => {
    if (isMember) whenIdle(preloadPages);
  }, [isMember]);

  return (
    <>
      <Header isMember={isMember} canSignIn={session === null && pathname === "/"} />
      <Outlet />
      <ConfirmHost />
      <ScrollRestoration />
    </>
  );
}

export function RootFallback() {
  return (
    <>
      <Header isMember={false} />
      <Page title="Synctudy">
        <Loading />
      </Page>
    </>
  );
}

export function RootError() {
  return (
    <Page title="문제가 생겼어요">
      <ErrorNotice>화면을 불러오지 못했어요. 새로고침해 주세요.</ErrorNotice>
      <div>
        <Button variant="primary" onPress={() => window.location.reload()}>
          새로고침
        </Button>
      </div>
    </Page>
  );
}
