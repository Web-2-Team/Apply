import { useEffect, useState } from "react";
import { RouterProvider } from "react-router-dom";
import CommonButton from "./components/Button/Button";
import { createAuthApi } from "./data/authApi";
import {
  getProjectSession,
  projectApiBaseUrl,
  requestSessionRefresh,
  setProjectSession,
  subscribeProjectSession,
  subscribeSessionRefresh,
} from "./data/session";
import { router } from "./router/index";
import "./App.css";

// 로그인 상태를 확인할 인증 API 객체를 앱 전체에서 재사용한다.
const authApi = createAuthApi({ baseUrl: projectApiBaseUrl });

function App() {
  // 서버 세션 확인이 끝날 때까지 화면을 잠시 보류한다.
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  // 세션 확인 요청 자체가 실패했는지 화면에 표시한다.
  const [sessionCheckFailed, setSessionCheckFailed] = useState(false);

  useEffect(() => {
    // 현재 실행 중인 세션 확인 요청을 기억한다.
    let pendingCheck;

    async function restoreSession() {
      // 이전 요청이 남아 있으면 중단하고 새 요청만 유지한다.
      pendingCheck?.abort();
      const controller = new AbortController();
      pendingCheck = controller;
      // 요청 시작 시점의 세션을 저장해 오래된 응답을 걸러낸다.
      const sessionAtStart = getProjectSession();

      try {
        // HttpOnly 쿠키를 기준으로 서버의 로그인 상태를 조회한다.
        const session = await authApi.readSession({ signal: controller.signal });
        // 조회 중 계정이 바뀌었으면 이전 응답으로 새 상태를 덮어쓰지 않는다.
        if (controller.signal.aborted || getProjectSession() !== sessionAtStart) {
          return;
        }
        // 서버에서 확인한 사용자 ID를 브라우저 상태에 반영한다.
        if (session?.userId !== sessionAtStart?.userId) {
          setProjectSession(session, { announce: false });
        }
        // 정상적으로 세션 확인을 끝냈음을 표시한다.
        setSessionCheckFailed(false);
      } catch {
        // 취소된 요청이 아니라면 세션 확인 실패 상태를 표시한다.
        if (!controller.signal.aborted && getProjectSession() === sessionAtStart) {
          setSessionCheckFailed(true);
        }
      } finally {
        // 현재 요청이 취소되지 않은 경우에만 로딩 화면을 닫는다.
        if (!controller.signal.aborted) {
          pendingCheck = undefined;
          setIsRestoringSession(false);
        }
      }
    }

    // 다른 탭에서 돌아오면 서버 세션을 다시 확인한다.
    function revalidateOnFocus() {
      if (!pendingCheck) void restoreSession();
    }

    // 다른 탭의 세션 변경 알림을 구독한다.
    const unsubscribeSessionRefresh = subscribeSessionRefresh(() => {
      void restoreSession();
    });
    // 현재 탭의 세션 상태 변경도 화면에 반영한다.
    const unsubscribeSession = subscribeProjectSession(() => {
      setSessionCheckFailed(false);
    });
    window.addEventListener("focus", revalidateOnFocus);
    // 앱이 처음 마운트될 때 세션을 확인한다.
    void restoreSession();
    return () => {
      // 앱이 사라지면 진행 중인 요청과 이벤트 구독을 정리한다.
      pendingCheck?.abort();
      unsubscribeSessionRefresh();
      unsubscribeSession();
      window.removeEventListener("focus", revalidateOnFocus);
    };
  }, []);

  if (isRestoringSession) {
    return <p role="status">로그인 상태를 확인하는 중이에요.</p>;
  }

  return (
    <>
      {sessionCheckFailed && (
        <div
          style={{
            position: "fixed",
            zIndex: 3,
            inset: "auto 1rem 1rem auto",
            maxWidth: "calc(100% - 2rem)",
            padding: "0.75rem 1rem",
            border: "1px solid var(--border)",
            borderRadius: "0.5rem",
            background: "var(--surface)",
          }}
        >
          <p role="alert">로그인 상태를 확인하지 못했어요.</p>
          <CommonButton type="button" onClick={requestSessionRefresh}>
            다시 시도
          </CommonButton>
        </div>
      )}
      <RouterProvider router={router} />
    </>
  );
}

export default App;
