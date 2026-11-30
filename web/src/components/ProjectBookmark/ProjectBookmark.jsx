import { FiBookmark } from "react-icons/fi";
import { useOutletContext } from "react-router-dom";
import CommonButton from "../Button/Button";
import { toggleSavedProject } from "../../data/workspace";
import "./ProjectBookmark.styles.css";

function ProjectBookmark({ project, className = "" }) {
  // 현재 공고가 저장되어 있는지 공통 workspace 상태에서 확인한다.
  const { workspace, setWorkspace } = useOutletContext();
  const saved = workspace.savedProjectIds.includes(project.id);

  // 저장 상태를 버튼에 표시하고 클릭 시 공통 workspace 상태를 갱신한다.
  return (
    <CommonButton
      variant="secondary"
      className={`project-bookmark ${className}`.trim()}
      aria-label={`${project.title} 공고 저장`}
      aria-pressed={saved}
      title={saved ? "저장 해제" : "공고 저장"}
      // 클릭할 때 저장 목록에 공고를 추가하거나 제거한다.
      onClick={() =>
        setWorkspace((current) =>
          toggleSavedProject(current, project.id),
        )
      }
    >
      <FiBookmark aria-hidden="true" />
    </CommonButton>
  );
}

export default ProjectBookmark;
