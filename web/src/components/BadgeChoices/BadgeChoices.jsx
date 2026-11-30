// 뱃지 선택 컴포넌트의 스타일을 불러온다.
import "./BadgeChoices.styles.css";

function BadgeChoices({ label, name, options, defaultValues = [] }) {
  // 전달받은 선택지와 기본 선택값으로 다중 선택 영역을 그린다.
  return (
    <fieldset className="badge-choices">
      {/* 여러 체크박스를 하나의 의미 있는 필드셋으로 묶는다. */}
      {/* 필드셋의 목적과 다중 선택 가능 여부를 표시한다. */}
      <legend className="common-input-label">
        {label} <span className="badge-choices-hint">여러 개 선택 가능</span>
      </legend>
      {/* 전달받은 선택지 목록을 뱃지 형태의 체크박스로 렌더링한다. */}
      <div className="badge-choices-options">
        {options.map((option) => (
          <label className="badge-choice" key={option}>
            {/* 각 선택지를 체크박스와 텍스트가 결합된 라벨로 만든다. */}
            {/* 같은 name을 사용해 선택된 값들이 하나의 FormData 목록으로 모이게 한다. */}
            <input
              type="checkbox"
              name={name}
              value={option}
              defaultChecked={defaultValues.includes(option)}
            />
            {/* 체크박스 옆에 사용자가 읽을 선택지 이름을 표시한다. */}
            <span>{option}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default BadgeChoices;
