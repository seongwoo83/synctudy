import { useSyncExternalStore } from "react";
import { create } from "zustand";

export type Theme = "system" | "light" | "dark";

/** index.html의 인라인 스크립트가 같은 키를 읽는다. */
const STORAGE_KEY = "synctudy:theme";
const BACKGROUND = { light: "#ffffff", dark: "#18181b" };

function readTheme(): Theme {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;

  // 모바일 브라우저의 주소창 색도 맞춘다.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const own = meta.media.includes("dark") ? "dark" : "light";
    meta.content = BACKGROUND[theme === "system" ? own : theme];
  }
}

type ThemeStore = { theme: Theme; setTheme: (theme: Theme) => void };

export const useTheme = create<ThemeStore>((set) => ({
  theme: readTheme(),
  setTheme: (theme) => {
    try {
      if (theme === "system") localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // 저장할 수 없는 환경에서는 이번 방문에만 적용한다.
    }
    applyTheme(theme);
    set({ theme });
  },
}));

export function initTheme(): void {
  applyTheme(readTheme());
  // 다른 탭에서 바꾼 설정을 따라간다.
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    const theme = readTheme();
    applyTheme(theme);
    useTheme.setState({ theme });
  });
}

const systemDark = () => window.matchMedia("(prefers-color-scheme: dark)");

function subscribeSystem(onChange: () => void) {
  const query = systemDark();
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** 지금 화면이 다크 모드인지 */
export function useIsDark(): boolean {
  const theme = useTheme((state) => state.theme);
  const system = useSyncExternalStore(subscribeSystem, () => systemDark().matches);
  return theme === "system" ? system : theme === "dark";
}
