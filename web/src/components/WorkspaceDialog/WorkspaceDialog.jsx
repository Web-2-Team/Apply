import { useEffect, useId, useRef } from "react";
import "./WorkspaceDialog.styles.css";

function isBackdrop(event) {
  const dialog = event.currentTarget;
  if (event.target !== dialog) return false;
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  return (
    event.clientX < left ||
    event.clientX >= right ||
    event.clientY < top ||
    event.clientY >= bottom
  );
}

function WorkspaceDialog({ title, onDismiss, children, className = "" }) {
  const dialogRef = useRef(null);
  const pressedBackdrop = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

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
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
}

export default WorkspaceDialog;
