import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import CommonInput from "../../components/Input/Input";
import CommonButton from "../../components/Button/Button";
import { createAuthApi } from "../../data/authApi";
import { projectApiBaseUrl } from "../../data/session";
import { loadWorkspace, saveWorkspace } from "../../data/workspace";
import { routes } from "../../router/routes";
import "./SignupPage.styles.css";

const auth = projectApiBaseUrl ? createAuthApi({ baseUrl: projectApiBaseUrl }) : null;
const resendDelaySeconds = 30;
const resendAt = new Map();
const sentToByEmail = new Map();

function secondsUntil(timestamp = 0) {
  return Math.max(0, Math.ceil((timestamp - Date.now()) / 1000));
}

function Signup() {
  const navigate = useNavigate();
  const form = useRef(null);
  const request = useRef(null);
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const waitingToResend = resendSeconds > 0;
  const currentEmail = email.trim();
  const emailKey = currentEmail.toLowerCase();
  const verified = Boolean(verifiedEmail && verifiedEmail === currentEmail);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (!waitingToResend) return;
    const timer = setInterval(() => {
      setResendSeconds(secondsUntil(resendAt.get(emailKey)));
    }, 250);
    return () => clearInterval(timer);
  }, [emailKey, waitingToResend]);

  async function runRequest(action, send, onSuccess) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(action);
    setError("");
    setNotice("");
    try {
      await send(controller.signal);
      if (!controller.signal.aborted) onSuccess();
    } catch (requestError) {
      if (!controller.signal.aborted) setError(requestError.message);
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending("");
    }
  }

  function changeEmail(event) {
    const value = event.target.value;
    setEmail(value);
    const key = value.trim().toLowerCase();
    setResendSeconds(secondsUntil(resendAt.get(key)));
    setSentTo(sentToByEmail.get(key) ?? "");
    setVerifiedEmail("");
    setCode("");
    setNotice("");
  }

  function sendCode() {
    if (request.current || secondsUntil(resendAt.get(emailKey)) > 0) return;
    if (!form.current.elements.email.reportValidity()) return;
    setSentTo("");
    setVerifiedEmail("");
    setCode("");
    void runRequest(
      "send",
      (signal) => auth.sendCode(currentEmail, { signal }),
      () => {
        setSentTo(currentEmail);
        sentToByEmail.set(emailKey, currentEmail);
        resendAt.set(emailKey, Date.now() + resendDelaySeconds * 1000);
        setResendSeconds(resendDelaySeconds);
        setNotice("학교 이메일로 인증 코드를 보냈어요.");
      },
    );
  }

  function verifyCode() {
    if (sentTo.trim().toLowerCase() !== emailKey) return;
    if (!code.trim()) {
      setError("이메일로 받은 인증 코드를 입력해 주세요.");
      return;
    }

    void runRequest(
      "verify",
      (signal) => auth.verifyCode(currentEmail, code.trim(), { signal }),
      () => {
        setVerifiedEmail(currentEmail);
        setCode("");
        setNotice("학교 이메일 인증을 완료했어요.");
      },
    );
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (request.current) return;
    const fields = new FormData(event.currentTarget);
    const name = fields.get("name").trim();
    const password = fields.get("password");
    setError("");

    if (!name) {
      setError("이름을 입력해 주세요.");
      return;
    }
    if (password !== fields.get("passwordConfirm")) {
      setError("비밀번호가 일치하지 않습니다.");
      return;
    }

    if (auth) {
      const number = fields.get("number").trim();
      const major = fields.get("major").trim();
      if (!number || !major) {
        setError("학번과 전공을 입력해 주세요.");
        return;
      }
      if (!verified) {
        setError("학교 이메일 인증을 완료해 주세요.");
        return;
      }
      void runRequest(
        "signup",
        (signal) => auth.signup({ name, number, email: currentEmail, password, major }, { signal }),
        () => navigate(routes.login, { replace: true, state: { signupComplete: true } }),
      );
      return;
    }

    const workspace = loadWorkspace();
    const saved = saveWorkspace({
      ...workspace,
      profile: { ...workspace.profile, name, email: currentEmail },
    });
    if (!saved) {
      setError("이 브라우저에 데모 프로필을 저장하지 못했어요.");
      return;
    }
    navigate(routes.projects);
  }

  return (
    <main className="signup-page">
      <div className="signup-container">
        <h1>회원가입</h1>
        <p className="signup-description">
          {auth
            ? "학교 이메일을 인증하고 계정을 만들어 주세요."
            : "이름과 이메일을 이 브라우저의 데모 프로필에 저장해요."}
        </p>

        <form
          ref={form}
          className="signup-form"
          onSubmit={handleSubmit}
          onChange={() => setError("")}
        >
          <CommonInput label="이름" name="name" placeholder="예: 김지우" autoComplete="name" disabled={Boolean(pending)} required />
          {auth && (
            <CommonInput label="학번" name="number" placeholder="학번을 입력해 주세요" disabled={Boolean(pending)} required />
          )}

          <div className="signup-email">
            <CommonInput
              label={auth ? "학교 이메일" : "이메일"}
              name="email"
              type="email"
              value={email}
              onChange={changeEmail}
              placeholder="name@example.com"
              autoComplete="email"
              disabled={Boolean(pending)}
              required
            />
            {auth && (
              <CommonButton
                variant="secondary"
                onClick={sendCode}
                disabled={Boolean(pending) || waitingToResend}
                loading={pending === "send"}
              >
                {waitingToResend
                  ? `${resendSeconds}초 후 재전송`
                  : sentTo
                    ? "코드 다시 보내기"
                    : "인증 코드 보내기"}
              </CommonButton>
            )}
          </div>

          {auth && sentTo && !verified && (
            <div className="signup-email">
              <CommonInput
                label="인증 코드"
                name="code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                disabled={Boolean(pending)}
              />
              <CommonButton variant="secondary" onClick={verifyCode} disabled={Boolean(pending)} loading={pending === "verify"}>
                코드 확인
              </CommonButton>
            </div>
          )}

          {auth && (
            <CommonInput label="전공" name="major" placeholder="전공을 입력해 주세요" disabled={Boolean(pending)} required />
          )}
          <CommonInput
            label="비밀번호"
            name="password"
            type="password"
            placeholder={auth ? "비밀번호를 입력해 주세요" : "데모용 비밀번호를 8자 이상 입력해 주세요"}
            autoComplete="new-password"
            minLength={auth ? undefined : 8}
            disabled={Boolean(pending)}
            required
          />
          <CommonInput
            label="비밀번호 확인"
            name="passwordConfirm"
            type="password"
            placeholder="비밀번호를 다시 입력해 주세요"
            autoComplete="new-password"
            disabled={Boolean(pending)}
            required
          />

          {notice && <p className="signup-notice" role="status">{notice}</p>}
          {error && <p className="signup-message" role="alert">{error}</p>}
          <CommonButton type="submit" className="signup-submit" disabled={Boolean(pending)} loading={pending === "signup"}>
            {auth ? "회원가입" : "데모 프로필 만들기"}
          </CommonButton>
        </form>

        <p className="signup-login-text">이미 계정이 있으신가요?</p>
        <Link className="signup-login-link" to={routes.login}>로그인</Link>
      </div>
    </main>
  );
}

export default Signup;
