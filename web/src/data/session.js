import { projectIdString } from "./projectData.js";

// 환경변수가 있으면 직접 API 주소를 사용하고 없으면 현재 웹 주소를 사용한다.
const configuredApiUrl = import.meta.env?.VITE_PROJECT_API_BASE_URL;
// API 주소를 세션 변경 알림 키와 API 클라이언트가 함께 사용한다.
export const projectApiBaseUrl = configuredApiUrl?.trim() || "/";

// 현재 탭에서 세션이 바뀌었을 때 실행할 리스너 모음이다.
const sessionListeners = new Set();
// 세션을 다시 확인하라는 알림을 받을 리스너 모음이다.
const refreshListeners = new Set();
// 다른 탭과 세션 변경 신호를 공유할 localStorage 키이다.
const sessionChangeKey = `apply-session-change:${projectApiBaseUrl}`;
// 새로고침하면 서버의 쿠키 세션을 확인하고 화면에 필요한 사용자 ID만 유지한다.
let currentSession = null;

export function getProjectSession() {
  return currentSession;
}

export function subscribeProjectSession(listener) {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

export function requestSessionRefresh() {
  refreshListeners.forEach((listener) => listener());
}

export function subscribeSessionRefresh(listener) {
  refreshListeners.add(listener);

  function handleStorageChange(event) {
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
  loginResult,
  { announce = true } = {},
) {
  // 서버 응답에서 안전한 양의 정수 사용자 ID만 세션으로 인정한다.
  const userId = projectIdString(loginResult?.userId);
  if (loginResult != null && !userId)
    throw new Error("서버 응답에서 사용자 ID를 확인할 수 없어요.");
  // 브라우저 메모리에는 토큰이 아니라 화면에 필요한 ID만 저장한다.
  currentSession = userId ? { userId } : null;
  // 현재 탭의 구독자에게 세션 변경을 알린다.
  sessionListeners.forEach((listener) => listener());
  if (!announce) return;

  try {
    // 다른 탭에는 계정 정보 없이 세션이 바뀌었다는 알림만 보낸다.
    // 다른 탭에는 사용자 ID를 노출하지 않고 변경 사실만 전달한다.
    localStorage.setItem(sessionChangeKey, "changed");
    localStorage.removeItem(sessionChangeKey);
  } catch {
    // 저장소를 사용할 수 없는 브라우저는 탭에 돌아올 때 다시 확인한다.
  }
}
