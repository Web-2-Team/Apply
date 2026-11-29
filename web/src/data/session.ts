import { projectIdString } from "./projectData.ts";

const configuredApiUrl: unknown = import.meta.env?.VITE_PROJECT_API_BASE_URL;
export const projectApiBaseUrl =
  typeof configuredApiUrl === "string" ? configuredApiUrl.trim() : "";

type Session = { userId: string };

const sessionListeners = new Set<() => void>();
const refreshListeners = new Set<() => void>();
const sessionChangeKey = `apply-session-change:${projectApiBaseUrl}`;
// 새로고침하면 서버의 쿠키 세션을 확인하고 화면에 필요한 사용자 ID만 유지한다.
let currentSession: Session | null = null;

export function getProjectSession() {
  return currentSession;
}

export function subscribeProjectSession(listener: () => void) {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

export function requestSessionRefresh() {
  refreshListeners.forEach((listener) => listener());
}

export function subscribeSessionRefresh(listener: () => void) {
  refreshListeners.add(listener);

  function handleStorageChange(event: StorageEvent) {
    // 다른 탭의 알림을 받아도 사용자 정보는 서버에서 다시 조회한다.
    if (event.key === sessionChangeKey && event.newValue) listener();
  }

  window.addEventListener("storage", handleStorageChange);
  return () => {
    refreshListeners.delete(listener);
    window.removeEventListener("storage", handleStorageChange);
  };
}

export function setProjectSession(
  loginResult: { userId: string | number } | null,
  { announce = true } = {},
) {
  const userId = projectIdString(loginResult?.userId);
  if (loginResult != null && !userId)
    throw new Error("서버 응답에서 사용자 ID를 확인할 수 없어요.");
  currentSession = userId ? { userId } : null;
  sessionListeners.forEach((listener) => listener());
  if (!announce) return;

  try {
    // 다른 탭에는 계정 정보 없이 세션이 바뀌었다는 알림만 보낸다.
    localStorage.setItem(sessionChangeKey, "changed");
    localStorage.removeItem(sessionChangeKey);
  } catch {
    // 저장소를 사용할 수 없는 브라우저는 탭에 돌아올 때 다시 확인한다.
  }
}
