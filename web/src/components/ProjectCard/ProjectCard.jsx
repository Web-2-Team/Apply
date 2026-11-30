// 상세 페이지 이동을 위한 링크 컴포넌트를 불러온다.
import { Link } from "react-router-dom";
// 공고 마감 문구와 분야 목록 변환 함수를 불러온다.
import { deadlineLabel, getProjectCategories } from "../../data/workspace";
// 공고 상세 경로를 생성하는 라우트 상수를 불러온다.
import { routes } from "../../router/routes";
// 공고 저장 버튼을 불러온다.
import ProjectBookmark from "../ProjectBookmark/ProjectBookmark";
// 카드 전용 스타일을 불러온다.
import "./ProjectCard.styles.css";

function ProjectCard({ project }) {
  // 카드에 표시할 공고 분야 목록을 계산한다.
  const categories = getProjectCategories(project);

  // 공고의 기본 정보와 저장 버튼을 카드로 표시한다.
  return (
    <article className="project-tile">
      {/* 카드 본문을 클릭하면 해당 공고 상세 페이지로 이동한다. */}
      <Link className="project-tile-link" to={routes.projectDetail(project.id)}>
        {/* 공고 마감 상태를 먼저 표시한다. */}
        <span className="project-tile-deadline">{deadlineLabel(project)}</span>
        {/* 공고 제목을 표시한다. */}
        <h3>{project.title}</h3>
        {/* 공고 한 줄 설명을 표시한다. */}
        <p>{project.description}</p>
        {/* 분야나 모집 인원이 있을 때만 부가 정보를 표시한다. */}
        {(categories.length > 0 || project.members != null) && (
          <div className="project-tile-meta">
            {/* 모집 분야를 모두 뱃지로 표시한다. */}
            {categories.map((category) => (
              <span key={category}>{category}</span>
            ))}
            {/* 모집 인원이 정의된 경우 인원 수를 표시한다. */}
            {project.members != null && <small>모집 {project.members}명</small>}
          </div>
        )}
      </Link>
      <ProjectBookmark className="project-tile-bookmark" project={project} />
    </article>
  );
}

export default ProjectCard;
