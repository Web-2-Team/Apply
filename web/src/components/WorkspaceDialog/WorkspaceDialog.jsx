// 다이얼로그 생명주기와 고유 제목 ID를 위한 React 훅을 불러온다.
import { useEffect, useId, useRef } from "react";
// 공통 다이얼로그 스타일을 불러온다.
import "./WorkspaceDialog.styles.css";

function isBackdrop(event) {
  // 이벤트가 dialog 바깥 영역에서 시작했는지 확인한다.
  const dialog = event.currentTarget;
  // dialog 내부 요소를 누른 경우에는 배경 클릭으로 처리하지 않는다.
  if (event.target !== dialog) return false;
  // 현재 dialog의 화면상 위치를 가져온다.
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  // 클릭 좌표가 실제 dialog 사각형 밖이면 배경 클릭으로 판단한다.
  return (
    event.clientX < left ||
    event.clientX >= right ||
    event.clientY < top ||
    event.clientY >= bottom
  );
}

function WorkspaceDialog({ title, onDismiss, children, className = "" }) {
  // 실제 dialog DOM을 직접 열고 닫기 위해 ref를 만든다.
  const dialogRef = useRef(null);
  // 포인터 다운과 클릭 사이의 배경 클릭 여부를 기억한다.
  const pressedBackdrop = useRef(false);
  // 제목과 dialog를 연결할 고유 ID를 만든다.
  const titleId = useId();

  useEffect(() => {
    // 현재 dialog DOM을 가져온다.
    const dialog = dialogRef.current;
    // 브라우저의 모달 dialog를 연다.
    dialog.showModal();
    // 컴포넌트가 사라질 때 dialog를 닫는다.
    return () => dialog.close();
  }, []);

  // 제목, 본문, 닫기 동작을 포함한 공통 모달을 렌더링한다.
  return (
    <dialog
      ref={dialogRef}
      className={`workspace-dialog ${className}`.trim()}
      aria-labelledby={titleId}
      onPointerDown={(event) => {
        pressedBackdrop.current = event.button === 0 && isBackdrop(event);
      }}
      onPointerCancel={() => {
        pressedBackdrop.current = false;
      }}
      onClick={(event) => {
        const dismiss = pressedBackdrop.current && isBackdrop(event);
        pressedBackdrop.current = false;
        if (dismiss) onDismiss();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
    >
      {/* dialog 제목을 접근성 ID와 연결한다. */}
      <h2 id={titleId}>{title}</h2>
      {/* 화면별 dialog 본문과 버튼을 삽입한다. */}
      {children}
    </dialog>
  );
}

export default WorkspaceDialog;
