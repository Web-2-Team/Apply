import { projectIdString } from "./projectData.ts";

const configuredApiUrl: unknown = import.meta.env?.VITE_PROJECT_API_BASE_URL;
export const projectApiBaseUrl =
  typeof configuredApiUrl === "string" ? configuredApiUrl.trim() : "";

type Session = { accessToken: string; userId: string };

// API 주소를 키에 포함해 서로 다른 서버의 로그인 상태를 구분한다.
const sessionStorageKey = `apply-project-session:${projectApiBaseUrl}`;
const sessionListeners = new Set<() => void>();

function parseSession(rawSession: unknown): Session | null {
  if (
    typeof rawSession !== "object" ||
    rawSession === null ||
    !("userId" in rawSession) ||
    !("accessToken" in rawSession)
  ) {
    return null;
  }
  const userId = projectIdString(rawSession.userId);
  const accessToken =
    typeof rawSession.accessToken === "string" ? rawSession.accessToken.trim() : "";
  return accessToken && userId ? { accessToken, userId } : null;
}

function restoreSession() {
  try {
    const savedSession = sessionStorage.getItem(sessionStorageKey);
    if (savedSession === null) return null;
    return parseSession(JSON.parse(savedSession));
  } catch {
    return null;
  }
}

let currentSession = restoreSession();

export function getProjectSession() {
  return currentSession;
}

export function subscribeProjectSession(listener: () => void) {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

export function setProjectSession(
  loginResult: { accessToken: string; userId: string | number } | null,
) {
  const nextSession = parseSession(loginResult);
  if (loginResult != null && !nextSession)
    throw new Error(
      "로그인 응답에서 액세스 토큰과 사용자 ID를 확인할 수 없어요.",
    );
  currentSession = nextSession;
  try {
    if (nextSession) sessionStorage.setItem(sessionStorageKey, JSON.stringify(nextSession));
    else sessionStorage.removeItem(sessionStorageKey);
  } catch {
    // 브라우저 저장소를 사용할 수 없어도 현재 탭에서 로그인 상태를 유지한다.
  }
  sessionListeners.forEach((listener) => listener());
}
