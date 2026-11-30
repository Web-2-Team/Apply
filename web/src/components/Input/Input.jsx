// 공통 입력창 스타일을 불러온다.
import "./Input.styles.css";

function CommonInput({
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  disabled = false,
  ...props
}) {
  // 라벨과 입력 속성을 하나의 재사용 가능한 입력창으로 렌더링한다.
  return (
    // label로 감싸 입력창과 라벨의 클릭 동작을 연결한다.
    <label className="common-input">
      {/* 라벨 값이 있을 때만 라벨 텍스트를 표시한다. */}
      {label && <span className="common-input-label"> {label} </span>}

      // 나머지 입력 속성과 공통 입력 속성을 실제 input에 전달한다.
      <input
        {...props}
        className="common-input-field"
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
      />
    </label>
  );
}

export default CommonInput;
