// 필터 열림 상태와 키보드 포커스를 관리하는 React 훅을 불러온다.
import { useEffect, useId, useRef, useState } from "react";
// 드롭다운 버튼에 사용할 아이콘을 불러온다.
import { FiCheck, FiChevronDown } from "react-icons/fi";

function ProjectFilter({ label, value, options, onChange }) {
  // 라벨, 선택값, 옵션 목록을 접근성 ID로 연결한다.
  const id = useId();
  const labelId = `${id}-label`;
  const valueId = `${id}-value`;
  const listId = `${id}-options`;
  const fieldRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  // 드롭다운 열림 여부와 현재 키보드 선택 위치를 저장한다.
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    // 닫힌 드롭다운은 포커스와 바깥 클릭 처리를 설정하지 않는다.
    if (!open) return;
    // 목록을 열었을 때 키보드 포커스를 목록으로 이동한다.
    listRef.current.focus({ preventScroll: true });

    function dismissOutside(event) {
      // 필터 영역 밖을 누르면 목록을 닫는다.
      if (!fieldRef.current?.contains(event.target)) setOpen(false);
    }

    // 바깥 클릭을 감지해 드롭다운을 닫는다.
    document.addEventListener("pointerdown", dismissOutside);
    // 드롭다운이 닫힐 때 전역 이벤트를 제거한다.
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [open]);

  useEffect(() => {
    // 목록이 닫혀 있으면 활성 옵션의 스크롤을 조정하지 않는다.
    if (!open) return;
    // 현재 활성화된 옵션을 가져온다.
    const list = listRef.current;
    const option = list.children[activeIndex];
    if (!option) return;

    // 활성 옵션이 목록 밖으로 나가면 보이도록 스크롤한다.
    const top = option.offsetTop;
    const bottom = top + option.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = bottom - list.clientHeight;
    }
  }, [open, activeIndex]);

  function openList() {
    // 현재 값의 위치를 초기 활성 옵션으로 지정한다.
    setActiveIndex(Math.max(0, options.indexOf(value)));
    // 옵션 목록을 연다.
    setOpen(true);
  }

  function closeList() {
    // 목록을 닫은 뒤 원래 버튼으로 포커스를 돌린다.
    buttonRef.current.focus();
    setOpen(false);
  }

  function selectOption(index) {
    // 선택된 옵션 값을 부모 컴포넌트에 전달한다.
    onChange(options[index]);
    // 선택이 끝나면 목록을 닫는다.
    closeList();
  }

  function handleKeyboard(event) {
    // 키보드 입력에 따라 활성 옵션을 이동하거나 선택한다.
    switch (event.key) {
      case "ArrowDown":
        // 다음 옵션으로 이동한다.
        event.preventDefault();
        setActiveIndex((index) => Math.min(index + 1, options.length - 1));
        break;
      case "ArrowUp":
        // 이전 옵션으로 이동한다.
        event.preventDefault();
        setActiveIndex((index) => Math.max(index - 1, 0));
        break;
      case "Home":
        // 첫 번째 옵션으로 이동한다.
        event.preventDefault();
        setActiveIndex(0);
        break;
      case "End":
        // 마지막 옵션으로 이동한다.
        event.preventDefault();
        setActiveIndex(options.length - 1);
        break;
      case "Enter":
      case " ":
        // 현재 활성 옵션을 선택한다.
        event.preventDefault();
        selectOption(activeIndex);
        break;
      case "Escape":
        // 선택을 취소하고 목록을 닫는다.
        event.preventDefault();
        closeList();
        break;
      case "Tab":
        // 다음 포커스 대상으로 이동하기 전에 목록을 닫는다.
        closeList();
        break;
      default: {
        // 일반 문자 입력은 해당 문자로 시작하는 옵션을 찾는다.
        if (
          event.key.length !== 1 ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey
        )
          return;
        const letter = event.key.toLowerCase();
        const indexAfter = options.findIndex(
          (option, index) =>
            index > activeIndex && option.toLowerCase().startsWith(letter),
        );
        const match =
          indexAfter === -1
            ? options.findIndex((option) =>
                option.toLowerCase().startsWith(letter),
              )
            : indexAfter;
        if (match !== -1) {
          event.preventDefault();
          setActiveIndex(match);
        }
      }
    }
  }

  return (
    // 라벨과 사용자 정의 listbox를 하나의 필터 컨트롤로 렌더링한다.
    <div className="projects-filter">
      <span id={labelId}>{label}</span>
      <div
        className="projects-filter-select"
        ref={fieldRef}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setOpen(false);
        }}
      >
        {/* 현재 선택값과 목록 열림 상태를 표시하는 버튼이다. */}
        <button
          ref={buttonRef}
          type="button"
          className="projects-filter-trigger"
          aria-labelledby={`${labelId} ${valueId}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          onClick={() => (open ? closeList() : openList())}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              openList();
            }
          }}
        >
          <span id={valueId}>{value}</span>
          <FiChevronDown aria-hidden="true" />
        </button>
        {/* 열림 상태일 때만 옵션 목록을 렌더링한다. */}
        {open && (
          <ul
            ref={listRef}
            id={listId}
            className="projects-filter-options"
            role="listbox"
            tabIndex={-1}
            aria-labelledby={labelId}
            aria-activedescendant={`${listId}-${activeIndex}`}
            onKeyDown={handleKeyboard}
          >
            {options.map((option, index) => (
              <li
                key={option}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={option === value}
                data-active={index === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => setActiveIndex(index)}
                onClick={() => selectOption(index)}
              >
                {/* 각 옵션은 마우스와 키보드로 선택할 수 있다. */}
                <span>{option}</span>
                {option === value && <FiCheck aria-hidden="true" />}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default ProjectFilter;
