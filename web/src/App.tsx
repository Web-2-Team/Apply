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

const authApi = projectApiBaseUrl
  ? createAuthApi({ baseUrl: projectApiBaseUrl })
  : null;

function App() {
  const [isRestoringSession, setIsRestoringSession] = useState(Boolean(authApi));
  const [sessionCheckFailed, setSessionCheckFailed] = useState(false);

  useEffect(() => {
    if (!authApi) return;
    const sessionApi = authApi;
    let pendingCheck: AbortController | undefined;

    async function restoreSession() {
      pendingCheck?.abort();
      const controller = new AbortController();
      pendingCheck = controller;
      const sessionAtStart = getProjectSession();

      try {
        const session = await sessionApi.readSession({ signal: controller.signal });
        // 조회가 끝나기 전에 로그인 상태가 바뀌면 새 세션을 덮어쓰지 않는다.
        if (controller.signal.aborted || getProjectSession() !== sessionAtStart) {
          return;
        }
        if (session?.userId !== sessionAtStart?.userId) {
          setProjectSession(session, { announce: false });
        }
        setSessionCheckFailed(false);
      } catch {
        if (!controller.signal.aborted && getProjectSession() === sessionAtStart) {
          setSessionCheckFailed(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          pendingCheck = undefined;
          setIsRestoringSession(false);
        }
      }
    }

    function revalidateOnFocus() {
      if (!pendingCheck) void restoreSession();
    }

    const unsubscribeSessionRefresh = subscribeSessionRefresh(() => {
      void restoreSession();
    });
    const unsubscribeSession = subscribeProjectSession(() => {
      setSessionCheckFailed(false);
    });
    window.addEventListener("focus", revalidateOnFocus);
    void restoreSession();
    return () => {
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
