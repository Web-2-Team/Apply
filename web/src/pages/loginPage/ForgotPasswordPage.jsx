// 로그인 화면으로 돌아가기 위한 Link를 불러온다.
import { Link } from "react-router-dom";
// 중앙 라우트 상수를 불러온다.
import { routes } from "../../router/routes";
// 로그인 페이지 공통 스타일을 불러온다.
import "./LoginPage.styles.css";

function ForgotPasswordPage() {
  // 현재는 인증 API 연결 전 안내 화면을 표시한다.
  return (
    <main className="login-page">
      <div className="login-container">
        {/* 화면 제목을 표시한다. */}
        <h1>비밀번호 재설정</h1>
        {/* 비밀번호 재설정 기능의 현재 상태를 안내한다. */}
        <p className="login-description">
          비밀번호 재설정은 계정 인증 기능이 연결되면 사용할 수 있어요.
        </p>
        {/* 로그인 화면으로 돌아가는 링크를 제공한다. */}
        <Link className="login-link" to={routes.login}>
          로그인으로 돌아가기
        </Link>
      </div>
    </main>
  );
}

export default ForgotPasswordPage;
