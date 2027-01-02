import { useEffect, useRef } from "react";
import {
  Link,
  Outlet,
  ScrollRestoration,
  useLocation,
  useRevalidator,
  useRouteError,
} from "react-router";
import { hasVerifiedEmail } from "@/features/auth/guards";
import { useSession, watchSession } from "@/features/auth/use-session";
import { queryClient } from "@/shared/api/query-client";
import { reloadForNewVersion } from "@/shared/lib/new-version";
import { useIsDark, useTheme } from "@/shared/lib/theme";
import { whenIdle } from "@/shared/lib/when-idle";
import { Button, ButtonLink } from "@/shared/ui/button";
import { ConfirmHost, dismissConfirm } from "@/shared/ui/confirm";
import { ErrorNotice, Loading } from "@/shared/ui/feedback";
import { MoonIcon, SunIcon } from "@/shared/ui/icons";
import { Mark } from "@/shared/ui/mark";
import { Page } from "@/shared/ui/page";
import { preloadPages } from "./pages";
import styles from "./root-layout.module.scss";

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

type HeaderProps = { isMember: boolean; canSignIn?: boolean; pathname?: string };

function Header({ isMember, canSignIn, pathname = "" }: HeaderProps) {
  // 팀 안의 화면(회차, 리포트, 정본)에서도 어디에 있는지 보이게 한다.
  const current = (section: string) => {
    if (pathname === section) return "page";
    return pathname.startsWith(`${section}/`) ? "true" : undefined;
  };
  return (
    <header className={styles.header}>
      <Link to="/" className={styles.logo}>
        <Mark width="26" height="22" />
        Synctudy
      </Link>
      <div className={styles.actions}>
        {isMember && (
          <>
            <ButtonLink
              to="/teams"
              variant="quiet"
              aria-current={current("/teams")}
              className={styles.nav}
            >
              내 팀
            </ButtonLink>
            <ButtonLink
              to="/settings/accounts"
              variant="quiet"
              aria-current={current("/settings/accounts")}
              className={styles.nav}
            >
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

  // 메인에는 문구만 두고, 사용 방법 화면에서는 자기 자신으로 가는 링크를 뺀다.
  const hasFooter = !["/", "/guide"].includes(pathname);

  return (
    <div className={styles.layout}>
      <Button
        className={styles.skip}
        onPress={() => document.querySelector("h1")?.focus({ preventScroll: false })}
      >
        본문으로 바로 가기
      </Button>
      <Header
        pathname={pathname}
        isMember={isMember}
        canSignIn={session === null && ["/", "/guide"].includes(pathname)}
      />
      <Outlet />
      {hasFooter && (
        <footer className={styles.footer}>
          <Link to="/guide">사용 방법</Link>
        </footer>
      )}
      <ConfirmHost />
      <ScrollRestoration />
    </div>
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
  const error = useRouteError();
  useEffect(() => reloadForNewVersion(error), [error]);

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
