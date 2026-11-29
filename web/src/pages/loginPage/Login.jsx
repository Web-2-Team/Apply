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

const authApi = projectApiBaseUrl
  ? createAuthApi({ baseUrl: projectApiBaseUrl })
  : null;

function Login() {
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
  const justSignedUp = authApi && navigationState?.signupComplete;

  let loginDescription = "데모용 이메일과 비밀번호를 입력하면 프로젝트를 둘러볼 수 있어요.";
  if (authApi) {
    loginDescription = justSignedUp
      ? "회원가입이 완료됐어요. 로그인해 주세요."
      : "학교 이메일과 비밀번호로 로그인해 주세요.";
  }

  useEffect(() => () => loginRequest.current?.abort(), []);

  async function submitLogin(event) {
    event.preventDefault();
    if (loginRequest.current) return;
    if (!authApi) {
      navigate(routes.projects);
      return;
    }

    const loginFields = new FormData(event.currentTarget);
    const email = loginFields.get("email").trim();
    const password = loginFields.get("password");
    const requestController = new AbortController();
    loginRequest.current = requestController;
    setIsLoggingIn(true);
    setErrorMessage("");
    try {
      const { userId } = await authApi.login(
        { email, password },
        { signal: requestController.signal },
      );
      const newSession = await authApi.readSession({ signal: requestController.signal });
      // 화면을 떠난 뒤 응답이 도착해도 세션을 바꾸거나 다시 이동하지 않는다.
      if (requestController.signal.aborted) return;
      if (newSession?.userId !== userId) {
        throw new Error("로그인 쿠키를 확인할 수 없어요. 브라우저의 쿠키 설정을 확인해 주세요.");
      }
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
        {(!authApi || !session) && (
          <>
            <p
              className="login-description"
              role={justSignedUp ? "status" : undefined}
            >
              {loginDescription}
            </p>
            <form className="login-form" onSubmit={submitLogin}>
              <CommonInput
                label={authApi ? "학교 이메일" : "이메일"}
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
                placeholder={
                  authApi ? "비밀번호를 입력해 주세요" : "데모용 비밀번호를 입력해 주세요"
                }
                autoComplete="current-password"
                disabled={isLoggingIn}
                required
              />

              <Link className="login-link" to={routes.forgotPassword}>
                비밀번호를 잊으셨나요?
              </Link>

              {errorMessage && <p className="login-error" role="alert">{errorMessage}</p>}
              <CommonButton type="submit" loading={isLoggingIn}>
                {authApi ? "로그인" : "데모 로그인"}
              </CommonButton>
            </form>
            <p className="signup-text">아직 계정이 없으신가요?</p>
            <Link className="login-link" to={routes.signup}>
              회원가입
            </Link>
          </>
        )}

        {authApi && (
          <p>
            <Link className="login-link" to={routes.projects}>프로젝트 둘러보기</Link>
          </p>
        )}
      </div>
    </main>
  );
}

export default Login;
