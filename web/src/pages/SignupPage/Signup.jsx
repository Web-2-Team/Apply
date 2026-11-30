import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import CommonInput from "../../components/Input/Input";
import CommonButton from "../../components/Button/Button";
import { createAuthApi } from "../../data/authApi";
import { projectApiBaseUrl } from "../../data/session";
import { majorChoices } from "../../data/workspace";
import { routes } from "../../router/routes";
import "./SignupPage.styles.css";

const authApi = createAuthApi({ baseUrl: projectApiBaseUrl });
const schoolEmailPattern = /^[^\s@]+@dsm\.hs\.kr$/i;

function Signup() {
  // 회원가입 완료 후 로그인 화면으로 이동할 라우터를 준비한다.
  const navigate = useNavigate();
  const activeRequest = useRef(null);
  const [isRequestPending, setIsRequestPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // 화면을 떠나면 진행 중인 회원가입 요청을 취소한다.
  useEffect(() => () => activeRequest.current?.abort(), []);

  async function submitSignup(event) {
    // 입력값을 읽고 서버에 보낼 회원가입 데이터로 만든다.
    event.preventDefault();
    if (activeRequest.current) return;
    const signupFields = new FormData(event.currentTarget);
    const name = signupFields.get("name").trim();
    const password = signupFields.get("password");
    const email = signupFields.get("email").trim();
    setErrorMessage("");

    if (!name) {
      setErrorMessage("이름을 입력해 주세요.");
      return;
    }
    // 학교 이메일 도메인을 프론트에서 먼저 검사한다.
    if (!schoolEmailPattern.test(email)) {
      setErrorMessage("dsm.hs.kr 학교 이메일만 가입할 수 있어요.");
      return;
    }
    if (password !== signupFields.get("passwordConfirm")) {
      setErrorMessage("비밀번호가 일치하지 않습니다.");
      return;
    }

    const studentNumber = signupFields.get("number").trim();
    const selectedMajors = signupFields.getAll("major");
    if (!studentNumber || selectedMajors.length === 0) {
      setErrorMessage("학번과 전공을 입력해 주세요.");
      return;
    }
    // 요청 중 중복 제출을 막고 취소 신호를 만든다.
    const requestController = new AbortController();
    activeRequest.current = requestController;
    setIsRequestPending(true);

    try {
      // 서버에서도 같은 이메일 정책과 필수값을 다시 검사한다.
      await authApi.signup(
        {
          name,
          number: studentNumber,
          email,
          password,
          major: selectedMajors.join(", "),
        },
        { signal: requestController.signal },
      );
      if (!requestController.signal.aborted) {
        // 가입 성공 후 로그인 화면에 완료 메시지를 전달한다.
        navigate(routes.login, { replace: true, state: { signupComplete: true } });
      }
    } catch (requestError) {
      if (!requestController.signal.aborted) setErrorMessage(requestError.message);
    } finally {
      activeRequest.current = null;
      if (!requestController.signal.aborted) setIsRequestPending(false);
    }
  }

  return (
    <main className="signup-page">
      <div className="signup-container">
        <h1>회원가입</h1>
        <p className="signup-description">
          이메일과 비밀번호로 계정을 만들어 주세요.
        </p>

        <form
          className="signup-form"
          onSubmit={submitSignup}
          onChange={() => setErrorMessage("")}
        >
          <CommonInput label="이름" name="name" placeholder="예: 김지우" autoComplete="name" disabled={isRequestPending} required />
          <CommonInput label="학번" name="number" placeholder="학번을 입력해 주세요" disabled={isRequestPending} required />
          <CommonInput
            label="이메일"
            name="email"
            type="email"
            placeholder="name@dsm.hs.kr"
            autoComplete="email"
            disabled={isRequestPending}
            required
          />
          <div className="major-choices" role="group" aria-label="전공">
            <span className="common-input-label"> 전공 </span>
            {majorChoices.map((major) => (
              <label className="major-choice" key={major}>
                <input
                  type="checkbox"
                  name="major"
                  value={major}
                  disabled={isRequestPending}
                />
                <span>{major}</span>
              </label>
            ))}
          </div>
          <CommonInput
            label="비밀번호"
            name="password"
            type="password"
            placeholder="비밀번호를 입력해 주세요"
            autoComplete="new-password"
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

          {errorMessage && <p className="signup-message" role="alert">{errorMessage}</p>}
          <CommonButton type="submit" className="signup-submit" disabled={isRequestPending} loading={isRequestPending}>
            회원가입
          </CommonButton>
        </form>

        <p className="signup-login-text">이미 계정이 있으신가요?</p>
        <Link className="signup-login-link" to={routes.login}>로그인</Link>
      </div>
    </main>
  );
}

export default Signup;
