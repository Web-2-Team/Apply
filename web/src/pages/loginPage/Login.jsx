import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import CommonInput from "../../components/Input/Input";
import CommonButton from "../../components/Button/Button";
import { createAuthApi } from "../../data/authApi";
import {
  getProjectSession,
  projectApiBaseUrl,
  setProjectSession,
  subscribeProjectSession,
} from "../../data/session";
import { routes } from "../../router/routes";
import "./LoginPage.styles.css";

const authApi = createAuthApi({ baseUrl: projectApiBaseUrl });

function Login() {
  // 로그인 성공 후 돌아갈 주소와 현재 세션을 준비한다.
  const navigate = useNavigate();
  const { state: navigationState } = useLocation();
  const requestedReturnPath = navigationState?.returnTo;
  // 공고에서 로그인하러 온 경우에는 공고 상세 경로만 복귀 주소로 사용한다.
  const loginDestination =
    typeof requestedReturnPath === "string" &&
    /^\/projects\/[1-9]\d*$/.test(requestedReturnPath)
      ? requestedReturnPath
      : routes.projects;
  const session = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSession,
  );
  const loginRequest = useRef(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const justSignedUp = navigationState?.signupComplete;
  const loginDescription = justSignedUp
    ? "회원가입이 완료됐어요. 로그인해 주세요."
    : "이메일과 비밀번호로 로그인해 주세요.";

  // 화면을 떠나면 진행 중인 로그인 요청을 취소한다.
  useEffect(() => () => loginRequest.current?.abort(), []);

  async function submitLogin(event) {
    // 폼 제출을 API 로그인 요청으로 변환한다.
    event.preventDefault();
    if (loginRequest.current) return;
    const loginFields = new FormData(event.currentTarget);
    const email = loginFields.get("email").trim();
    const password = loginFields.get("password");
    // 중복 제출을 막고 요청 취소 신호를 만든다.
    const requestController = new AbortController();
    loginRequest.current = requestController;
    setIsLoggingIn(true);
    setErrorMessage("");
    try {
      // 먼저 로그인 API를 호출해 서버가 발급한 사용자 ID를 받는다.
      const { userId } = await authApi.login(
        { email, password },
        { signal: requestController.signal },
      );
      // 쿠키가 실제로 저장되었는지 세션 API로 다시 확인한다.
      const newSession = await authApi.readSession({ signal: requestController.signal });
      // 화면을 떠난 뒤 응답이 도착해도 세션을 바꾸거나 다시 이동하지 않는다.
      if (requestController.signal.aborted) return;
      if (newSession?.userId !== userId) {
        throw new Error("로그인 쿠키를 확인할 수 없어요. 브라우저의 쿠키 설정을 확인해 주세요.");
      }
      // 검증된 세션을 전역 상태에 저장하고 원래 화면으로 이동한다.
      setProjectSession(newSession);
      navigate(loginDestination, { replace: true });
    } catch (requestError) {
      if (!requestController.signal.aborted) setErrorMessage(requestError.message);
    } finally {
      loginRequest.current = null;
      if (!requestController.signal.aborted) setIsLoggingIn(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-container">
        <h1>로그인</h1>
        {!session && (
          <>
            <p
              className="login-description"
              role={justSignedUp ? "status" : undefined}
            >
              {loginDescription}
            </p>
            <form className="login-form" onSubmit={submitLogin}>
              <CommonInput
                label="이메일"
                name="email"
                type="email"
                placeholder="name@example.com"
                autoComplete="username"
                disabled={isLoggingIn}
                required
              />

              <CommonInput
                label="비밀번호"
                name="password"
                type="password"
                placeholder="비밀번호를 입력해 주세요"
                autoComplete="current-password"
                disabled={isLoggingIn}
                required
              />

              <Link className="login-link" to={routes.forgotPassword}>
                비밀번호를 잊으셨나요?
              </Link>

              {errorMessage && <p className="login-error" role="alert">{errorMessage}</p>}
              <CommonButton type="submit" loading={isLoggingIn}>
                로그인
              </CommonButton>
            </form>
            <p className="signup-text">아직 계정이 없으신가요?</p>
            <Link className="login-link" to={routes.signup}>
              회원가입
            </Link>
          </>
        )}

        <p>
          <Link className="login-link" to={routes.projects}>프로젝트 둘러보기</Link>
        </p>
      </div>
    </main>
  );
}

export default Login;
