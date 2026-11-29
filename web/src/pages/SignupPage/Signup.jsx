import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import CommonInput from "../../components/Input/Input";
import CommonButton from "../../components/Button/Button";
import { createAuthApi } from "../../data/authApi";
import { projectApiBaseUrl } from "../../data/session";
import { loadWorkspace, saveWorkspace } from "../../data/workspace";
import { routes } from "../../router/routes";
import "./SignupPage.styles.css";

const authApi = projectApiBaseUrl ? createAuthApi({ baseUrl: projectApiBaseUrl }) : null;
const resendDelaySeconds = 30;
const resendAvailableAtByEmail = new Map();

function getResendWaitSeconds(emailKey) {
  const resendAvailableAt = resendAvailableAtByEmail.get(emailKey) ?? 0;
  return Math.max(0, Math.ceil((resendAvailableAt - Date.now()) / 1000));
}

function Signup() {
  const navigate = useNavigate();
  const signupForm = useRef(null);
  const activeRequest = useRef(null);
  const [email, setEmail] = useState("");
  const [hasSentCode, setHasSentCode] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [pendingAction, setPendingAction] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [resendWaitSeconds, setResendWaitSeconds] = useState(0);
  const isWaitingToResend = resendWaitSeconds > 0;
  const isRequestPending = Boolean(pendingAction);
  const currentEmail = email.trim();
  const emailKey = currentEmail.toLowerCase();
  const isEmailVerified = Boolean(verifiedEmail && verifiedEmail === currentEmail);
  const sendCodeLabel = hasSentCode ? "코드 다시 보내기" : "인증 코드 보내기";

  useEffect(() => () => activeRequest.current?.abort(), []);

  useEffect(() => {
    if (!isWaitingToResend) return;
    // 탭을 벗어났다가 돌아와도 실제 재전송 가능 시각을 기준으로 남은 시간을 계산한다.
    const timerId = setInterval(() => {
      setResendWaitSeconds(getResendWaitSeconds(emailKey));
    }, 250);
    return () => clearInterval(timerId);
  }, [emailKey, isWaitingToResend]);

  async function runAuthRequest(action, sendRequest, onSuccess, onFailure) {
    if (activeRequest.current) return;
    const requestController = new AbortController();
    activeRequest.current = requestController;
    setPendingAction(action);
    setErrorMessage("");
    setStatusMessage("");
    try {
      await sendRequest(requestController.signal);
      if (!requestController.signal.aborted) onSuccess();
    } catch (requestError) {
      if (!requestController.signal.aborted) {
        setErrorMessage(requestError.message);
        onFailure?.();
      }
    } finally {
      activeRequest.current = null;
      if (!requestController.signal.aborted) setPendingAction("");
    }
  }

  function resetVerification() {
    setVerifiedEmail("");
    setVerificationCode("");
  }

  function changeEmail(event) {
    const newEmail = event.target.value;
    const newEmailKey = newEmail.trim().toLowerCase();
    setEmail(newEmail);
    // 주소를 바꾸면 코드 입력과 인증 결과는 초기화하고 주소별 재전송 기록은 유지한다.
    setResendWaitSeconds(getResendWaitSeconds(newEmailKey));
    setHasSentCode(resendAvailableAtByEmail.has(newEmailKey));
    resetVerification();
    setStatusMessage("");
  }

  function requestVerificationCode() {
    if (activeRequest.current || getResendWaitSeconds(emailKey) > 0) return;
    if (!signupForm.current.elements.email.reportValidity()) return;
    setHasSentCode(false);
    resetVerification();
    resendAvailableAtByEmail.set(emailKey, Date.now() + resendDelaySeconds * 1000);
    setResendWaitSeconds(resendDelaySeconds);
    void runAuthRequest(
      "sendCode",
      (signal) => authApi.sendCode(currentEmail, { signal }),
      () => {
        setHasSentCode(true);
        setStatusMessage("학교 이메일로 인증 코드를 보냈어요.");
      },
      () => {
        resendAvailableAtByEmail.delete(emailKey);
        setResendWaitSeconds(0);
      },
    );
  }

  function confirmVerificationCode() {
    if (!hasSentCode) return;
    const trimmedCode = verificationCode.trim();
    if (!trimmedCode) {
      setErrorMessage("이메일로 받은 인증 코드를 입력해 주세요.");
      return;
    }

    void runAuthRequest(
      "verifyCode",
      (signal) => authApi.verifyCode(currentEmail, trimmedCode, { signal }),
      () => {
        setVerifiedEmail(currentEmail);
        setVerificationCode("");
        setStatusMessage("학교 이메일 인증을 완료했어요.");
      },
    );
  }

  function submitSignup(event) {
    event.preventDefault();
    if (activeRequest.current) return;
    const signupFields = new FormData(event.currentTarget);
    const name = signupFields.get("name").trim();
    const password = signupFields.get("password");
    setErrorMessage("");

    if (!name) {
      setErrorMessage("이름을 입력해 주세요.");
      return;
    }
    if (password !== signupFields.get("passwordConfirm")) {
      setErrorMessage("비밀번호가 일치하지 않습니다.");
      return;
    }

    if (!authApi) {
      // 데모에서는 브라우저에 프로필만 저장한다.
      const workspace = loadWorkspace();
      const isProfileSaved = saveWorkspace({
        ...workspace,
        profile: { ...workspace.profile, name, email: currentEmail },
      });
      if (!isProfileSaved) {
        setErrorMessage("이 브라우저에 데모 프로필을 저장하지 못했어요.");
        return;
      }
      navigate(routes.projects);
      return;
    }

    const studentNumber = signupFields.get("number").trim();
    const major = signupFields.get("major").trim();
    if (!studentNumber || !major) {
      setErrorMessage("학번과 전공을 입력해 주세요.");
      return;
    }
    if (!isEmailVerified) {
      setErrorMessage("학교 이메일 인증을 완료해 주세요.");
      return;
    }
    void runAuthRequest(
      "signup",
      (signal) => authApi.signup(
        { name, number: studentNumber, email: currentEmail, password, major },
        { signal },
      ),
      () => navigate(routes.login, { replace: true, state: { signupComplete: true } }),
    );
  }

  return (
    <main className="signup-page">
      <div className="signup-container">
        <h1>회원가입</h1>
        <p className="signup-description">
          {authApi
            ? "학교 이메일을 인증하고 계정을 만들어 주세요."
            : "이름과 이메일을 이 브라우저의 데모 프로필에 저장해요."}
        </p>

        <form
          ref={signupForm}
          className="signup-form"
          onSubmit={submitSignup}
          onChange={() => setErrorMessage("")}
        >
          <CommonInput label="이름" name="name" placeholder="예: 김지우" autoComplete="name" disabled={isRequestPending} required />
          {authApi && (
            <CommonInput label="학번" name="number" placeholder="학번을 입력해 주세요" disabled={isRequestPending} required />
          )}

          <div className="signup-email">
            <CommonInput
              label={authApi ? "학교 이메일" : "이메일"}
              name="email"
              type="email"
              value={email}
              onChange={changeEmail}
              placeholder="name@example.com"
              autoComplete="email"
              disabled={isRequestPending}
              required
            />
            {authApi && (
              <CommonButton
                variant="secondary"
                onClick={requestVerificationCode}
                disabled={isRequestPending || isWaitingToResend}
                loading={pendingAction === "sendCode"}
              >
                {isWaitingToResend ? `${resendWaitSeconds}초 후 재전송` : sendCodeLabel}
              </CommonButton>
            )}
          </div>

          {authApi && hasSentCode && !isEmailVerified && (
            <div className="signup-email">
              <CommonInput
                label="인증 코드"
                name="code"
                value={verificationCode}
                onChange={(event) => setVerificationCode(event.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                disabled={isRequestPending}
              />
              <CommonButton variant="secondary" onClick={confirmVerificationCode} disabled={isRequestPending} loading={pendingAction === "verifyCode"}>
                코드 확인
              </CommonButton>
            </div>
          )}

          {authApi && (
            <CommonInput label="전공" name="major" placeholder="전공을 입력해 주세요" disabled={isRequestPending} required />
          )}
          <CommonInput
            label="비밀번호"
            name="password"
            type="password"
            placeholder={authApi ? "비밀번호를 입력해 주세요" : "데모용 비밀번호를 8자 이상 입력해 주세요"}
            autoComplete="new-password"
            minLength={authApi ? undefined : 8}
            disabled={isRequestPending}
            required
          />
          <CommonInput
            label="비밀번호 확인"
            name="passwordConfirm"
            type="password"
            placeholder="비밀번호를 다시 입력해 주세요"
            autoComplete="new-password"
            disabled={isRequestPending}
            required
          />

          {statusMessage && <p className="signup-notice" role="status">{statusMessage}</p>}
          {errorMessage && <p className="signup-message" role="alert">{errorMessage}</p>}
          <CommonButton type="submit" className="signup-submit" disabled={isRequestPending} loading={pendingAction === "signup"}>
            {authApi ? "회원가입" : "데모 프로필 만들기"}
          </CommonButton>
        </form>

        <p className="signup-login-text">이미 계정이 있으신가요?</p>
        <Link className="signup-login-link" to={routes.login}>로그인</Link>
      </div>
    </main>
  );
}

export default Signup;
