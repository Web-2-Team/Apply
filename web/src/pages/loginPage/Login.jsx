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

const auth = projectApiBaseUrl
  ? createAuthApi({ baseUrl: projectApiBaseUrl })
  : null;

function Login() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const returnTo =
    typeof state?.returnTo === "string" && /^\/projects\/[1-9]\d*$/.test(state.returnTo)
      ? state.returnTo
      : routes.projects;
  const session = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSession,
  );
  const request = useRef(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => request.current?.abort(), []);

  async function handleSubmit(event) {
    event.preventDefault();
    if (request.current) return;
    if (!auth) {
      navigate(routes.projects);
      return;
    }

    const form = new FormData(event.currentTarget);
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    try {
      const loginSession = await auth.login(
        { email: form.get("email").trim(), password: form.get("password") },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      setProjectSession(loginSession);
      navigate(returnTo, { replace: true });
    } catch (requestError) {
      if (!controller.signal.aborted) setError(requestError.message);
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-container">
        <h1>로그인</h1>
        {(!auth || !session) && (
          <>
            <p
              className="login-description"
              role={auth && state?.signupComplete ? "status" : undefined}
            >
              {auth
                ? state?.signupComplete
                  ? "회원가입이 완료됐어요. 로그인해 주세요."
                  : "학교 이메일과 비밀번호로 로그인해 주세요."
                : "데모용 이메일과 비밀번호를 입력하면 프로젝트를 둘러볼 수 있어요."}
            </p>
            <form className="login-form" onSubmit={handleSubmit}>
              <CommonInput
                label={auth ? "학교 이메일" : "이메일"}
                name="email"
                type="email"
                placeholder="name@example.com"
                autoComplete="username"
                disabled={pending}
                required
              />

              <CommonInput
                label="비밀번호"
                name="password"
                type="password"
                placeholder={
                  auth ? "비밀번호를 입력해 주세요" : "데모용 비밀번호를 입력해 주세요"
                }
                autoComplete="current-password"
                disabled={pending}
                required
              />

              <Link className="login-link" to={routes.forgotPassword}>
                비밀번호를 잊으셨나요?
              </Link>

              {error && <p className="login-error" role="alert">{error}</p>}
              <CommonButton type="submit" loading={pending}>
                {auth ? "로그인" : "데모 로그인"}
              </CommonButton>
            </form>
            <p className="signup-text">아직 계정이 없으신가요?</p>
            <Link className="login-link" to={routes.signup}>
              회원가입
            </Link>
          </>
        )}

        {auth && (
          <p>
            <Link className="login-link" to={routes.projects}>프로젝트 둘러보기</Link>
          </p>
        )}
      </div>
    </main>
  );
}

export default Login;
