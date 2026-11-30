// 공통 버튼 스타일을 불러온다.
import "./Button.styles.css";

function CommonButton({
  children,
  onClick,
  type = "button",
  variant = "primary",
  disabled = false,
  loading = false,
  className = "",
  ...props
}) {
  // 전달받은 변형과 상태를 실제 HTML 버튼 속성으로 변환한다.
  return (
    // 외부에서 전달된 기본 버튼 속성을 먼저 적용한다.
    <button
      {...props}
      type={type}
      className={`common-button common-button--${variant} ${className}`.trim()}
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading}
    >
      {/* 로딩 중에는 기존 버튼 문구 대신 처리 중 문구를 보여준다. */}
      {loading ? "처리 중..." : children}
    </button>
  );
}

export default CommonButton;
