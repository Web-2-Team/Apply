import { useMemo } from "react";
import { Link, useOutletContext } from "react-router-dom";
import CommonButton from "../../components/Button/Button";
import ProjectCard from "../../components/ProjectCard/ProjectCard";
import { fromProjectDetail } from "../../data/projectData.js";
import useRequest from "../../data/useRequest.js";
import { routes } from "../../router/routes";
import "./SavedProjectsPage.styles.css";

function SavedProjectsPage() {
  // 공통 레이아웃에서 전체 공고와 저장한 ID를 가져온다.
  const {
    workspace: { projects, savedProjectIds },
    openProjects,
    projectList,
    projectApi,
    apiUserId,
  } = useOutletContext();
  // 이미 전체 목록에 있는 공고를 빠르게 찾기 위한 Map을 만든다.
  const projectsById = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  );
  // 목록 응답에 없는 저장 공고는 상세 API로 따로 조회한다.
  const missingProjectIds = useMemo(
    () => savedProjectIds.filter((id) => !projectsById.has(id)),
    [projectsById, savedProjectIds],
  );
  // 누락된 공고 상세를 병렬로 조회하는 요청 함수를 만든다.
  const detailRequest = useMemo(() => {
    if (projectList.loading || missingProjectIds.length === 0)
      return null;
    return async (signal) =>
      Promise.all(
        missingProjectIds.map(async (id) => {
          try {
            const project = fromProjectDetail(
              await projectApi.read(id, { signal }),
              id,
              apiUserId,
            );
            return project
              ? { id, project }
              : { id, error: "공고를 찾을 수 없어요." };
          } catch (error) {
            if (signal.aborted) throw error;
            return {
              id,
              error:
                error instanceof Error
                  ? error.message
                  : "공고 정보를 불러오지 못했어요.",
            };
          }
        }),
      );
  }, [apiUserId, missingProjectIds, projectApi, projectList.loading]);
  const projectDetails = useRequest(detailRequest);
  const detailProjectsById = new Map(
    (projectDetails.data ?? [])
      .filter(({ project }) => project)
      .map(({ id, project }) => [id, project]),
  );
  const allProjectsById = new Map([...projectsById, ...detailProjectsById]);
  // 저장 ID 순서를 유지하면서 실제 공고 데이터를 조합한다.
  const savedProjects = savedProjectIds.map(
    (id) =>
      allProjectsById.get(id) ?? {
        id,
        title: "공고 정보를 불러올 수 없어요",
        description: "다시 시도하거나 저장을 해제할 수 있어요.",
        recruiting: false,
        deadline: "",
      },
  );
  const hasDetailErrors = projectDetails.data?.some(({ error }) => error);

  return (
    <main className="saved-projects">
      <h1>저장한 공고</h1>
      {projectList.loading ? (
        <p role="status">공고를 불러오는 중이에요.</p>
      ) : (
        <>
          {projectList.error && (
            <div className="saved-projects-empty">
              <p role="alert">{projectList.error}</p>
              <CommonButton variant="secondary" onClick={projectList.reload}>
                다시 불러오기
              </CommonButton>
            </div>
          )}
          {projectDetails.loading && (
            <p role="status">저장한 공고 정보를 불러오는 중이에요.</p>
          )}
          {hasDetailErrors && (
            <div className="saved-projects-empty">
              <p role="alert">
                일부 공고 정보를 불러오지 못했어요. 저장을 해제하거나 다시
                시도해 주세요.
              </p>
              <CommonButton variant="secondary" onClick={projectDetails.reload}>
                다시 불러오기
              </CommonButton>
            </div>
          )}
          <h2 aria-live="polite">총 {savedProjects.length}개</h2>
          {savedProjects.length > 0 ? (
            <section
              className="project-card-grid"
              aria-label="저장한 공고 목록"
            >
              {savedProjects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </section>
          ) : (
            <div className="saved-projects-empty">
              <p>아직 저장한 공고가 없어요.</p>
              <Link to={routes.projects} onClick={openProjects}>
                프로젝트 찾기
              </Link>
            </div>
          )}
        </>
      )}
    </main>
  );
}

export default SavedProjectsPage;
