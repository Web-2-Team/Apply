import { useRef, useState } from "react";
import {
  FiChevronRight,
  FiFolder,
  FiMoreHorizontal,
  FiPlus,
} from "react-icons/fi";
import {
  Link,
  useNavigate,
  useOutletContext,
  useSearchParams,
} from "react-router-dom";
import CommonButton from "../../components/Button/Button";
import WorkspaceDialog from "../../components/WorkspaceDialog/WorkspaceDialog";
import { matchesProjectSearch } from "../../data/projectSearch";
import { routes } from "../../router/routes";
import "./PostingsPage.styles.css";

const postingStatusLabels = {
  open: "모집 중",
  review: "심사 중",
  closed: "마감",
};

function formatDeadlineTime({ deadlineHour, deadlineMinute, deadlineSecond }) {
  // 공고의 시·분·초를 화면에 표시할 문자열로 만든다.
  if (deadlineHour == null) return "";
  return [deadlineHour, deadlineMinute ?? "00", deadlineSecond]
    .filter((part) => part != null)
    .join(":");
}

function PostingsPage() {
  // 공고자 화면에서 사용할 API와 목록 상태를 가져온다.
  const { projectApi, projectList, createdList, apiUserId } =
    useOutletContext();
  const navigate = useNavigate();
  const [postingToDelete, setPostingToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const deleteRequestInProgress = useRef(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("recent");
  const [searchParams, setSearchParams] = useSearchParams();
  const searchQuery = searchParams.get("q") ?? "";
  const isLoadingPostings = createdList.loading;
  const listError = createdList.error;
  const managedProjects = createdList.data ?? [];
  const totalApplicantCount = managedProjects.reduce(
    (total, project) => total + (project.applicantCount ?? 0),
    0,
  );
  const openPostingCount = managedProjects.filter(
    ({ postingState }) => postingState === "open",
  ).length;
  const canShowList = !isLoadingPostings && !listError;
  const hasAllPostingStatuses = managedProjects.every(({ postingState }) => postingState);
  // 상태 필터와 검색어를 모두 만족하는 내 공고만 남긴다.
  const visiblePostings = managedProjects.filter((project) => {
    if (statusFilter !== "all" && project.postingState !== statusFilter) return false;
    return matchesProjectSearch(project, searchQuery);
  });

  // 마감일 순서가 선택되지 않으면 서버 목록의 순서를 유지한다.
  if (sortOrder === "deadline") {
    visiblePostings.sort((first, second) => {
      const firstDeadline = `${first.deadline}T${formatDeadlineTime(first)}`;
      const secondDeadline = `${second.deadline}T${formatDeadlineTime(second)}`;
      return firstDeadline.localeCompare(secondDeadline);
    });
  }

  // 검색어를 URL 쿼리에 기록해 새로고침 후에도 유지한다.
  function updateSearch(searchText) {
    const nextSearchParams = new URLSearchParams(searchParams);
    if (searchText) nextSearchParams.set("q", searchText);
    else nextSearchParams.delete("q");
    setSearchParams(nextSearchParams, { replace: true });
  }

  async function confirmDeletion() {
    // 삭제 요청이 중복으로 실행되지 않게 한다.
    if (deleteRequestInProgress.current) return;
    deleteRequestInProgress.current = true;
    setIsDeleting(true);
    setDeleteError("");
    try {
      // 서버에서 실제 공고를 삭제한다.
      await projectApi.remove(postingToDelete.id);
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "공고를 삭제하지 못했어요. 다시 시도해 주세요.",
      );
      return;
    } finally {
      deleteRequestInProgress.current = false;
      setIsDeleting(false);
    }
    // 삭제 성공 후 확인 모달을 닫고 목록을 다시 조회한다.
    setPostingToDelete(null);
    // 삭제가 끝나면 탐색 화면과 관리 화면의 목록을 함께 갱신한다.
    projectList.reload();
    createdList.reload();
  }

  return (
    <main className="creator-page creator-dashboard">
      <div className="creator-dashboard-heading">
        <div>
          <p className="creator-eyebrow">CREATOR WORKSPACE</p>
          <h1>공고 관리</h1>
          <p className="creator-description">
            등록한 프로젝트 공고를 관리하고 지원자를 검토하세요.
          </p>
        </div>
        <CommonButton
          className="creator-primary creator-register-button"
          onClick={() => navigate(apiUserId ? routes.newPosting : routes.login)}
        >
          <FiPlus aria-hidden="true" /> 공고 등록하기
        </CommonButton>
      </div>

      {canShowList && (
        <section
          className="creator-overview"
          aria-label="공고 요약"
        >
          <div>
            <span>전체 공고</span>
            <strong>{managedProjects.length}</strong>
            {hasAllPostingStatuses && (
              <small>{openPostingCount}개 모집 중</small>
            )}
          </div>
          <div>
            <span>전체 지원</span>
            <strong>{totalApplicantCount}</strong>
          </div>
        </section>
      )}

      <section aria-labelledby="creator-posting-list">
        <div className="creator-list-top">
          <h2 id="creator-posting-list">내 프로젝트 공고</h2>
          {canShowList && (
            <div className="creator-filters">
              <select
                aria-label="공고 상태"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="all">전체 상태</option>
                {Object.entries(postingStatusLabels).map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                aria-label="공고 정렬"
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value)}
              >
                <option value="recent">
                  기본 순서
                </option>
                <option value="deadline">마감 임박순</option>
              </select>
              <input
                type="search"
                maxLength={120}
                value={searchQuery}
                onChange={(event) => updateSearch(event.target.value)}
                aria-label="내 공고 검색"
                placeholder="공고 검색"
              />
            </div>
          )}
        </div>
        {canShowList && searchQuery.trim() && (
          <p className="creator-search-results" role="status">
            검색 결과 {visiblePostings.length}개
          </p>
        )}
        {isLoadingPostings && (
          <p className="creator-empty" role="status">
            공고 목록을 불러오는 중이에요.
          </p>
        )}
        {listError && (
          <div className="creator-empty">
            <p className="workspace-form-error" role="alert">
              {listError}
            </p>
            {apiUserId ? (
              <CommonButton variant="secondary" onClick={createdList.reload}>
                다시 불러오기
              </CommonButton>
            ) : (
              <Link to={routes.login}>로그인</Link>
            )}
          </div>
        )}
        {canShowList &&
          (visiblePostings.length > 0 ? (
            <ul className="creator-posting-list">
              <li className="creator-list-labels" aria-hidden="true">
                <span>공고명</span>
                <span>상태</span>
                <span>지원자</span>
                <span>마감일</span>
                <span />
              </li>
              {visiblePostings.map((project) => (
                <li className="creator-posting-row" key={project.id}>
                  <div className="creator-row-title">
                    <span className="creator-row-icon">
                      <FiFolder aria-hidden="true" />
                    </span>
                    <div>
                      <Link to={routes.createdPosting(project.id)}>
                        {project.title}
                      </Link>
                      {project.description && <span>{project.description}</span>}
                    </div>
                  </div>
                  <span
                    className={`creator-posting-state${project.postingState ? ` creator-posting-state--${project.postingState}` : ""}`}
                  >
                    {postingStatusLabels[project.postingState] ?? project.statusLabel}
                  </span>
                  <Link
                    className="creator-secondary creator-row-review"
                    to={routes.reviewPosting(project.id)}
                    aria-label={`${project.title} 지원자 심사`}
                  >
                    {project.applicantCount ?? 0}명 지원{" "}
                    <FiChevronRight aria-hidden="true" />
                  </Link>
                  <time
                    dateTime={
                      project.deadlineHour
                        ? `${project.deadline}T${formatDeadlineTime(project)}`
                        : project.deadline
                    }
                  >
                    {project.deadline}
                    {project.deadlineHour && (
                      <span>{formatDeadlineTime(project)}</span>
                    )}
                  </time>
                  <details className="creator-row-menu">
                    <summary aria-label={`${project.title} 관리 메뉴`}>
                      <FiMoreHorizontal aria-hidden="true" />
                    </summary>
                    <div>
                      <Link to={routes.createdPosting(project.id)}>공고 보기</Link>
                      <Link to={routes.reviewPosting(project.id)}>지원자 심사</Link>
                      <Link to={routes.editPosting(project.id)}>공고 수정</Link>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.currentTarget.closest("details").open = false;
                          setDeleteError("");
                          setPostingToDelete(project);
                        }}
                      >
                        공고 삭제
                      </button>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          ) : (
            <p className="creator-empty">
              {managedProjects.length
                ? "조건에 맞는 공고가 없어요."
                : "등록한 공고가 아직 없어요."}
            </p>
          ))}
      </section>

      {postingToDelete && (
        <WorkspaceDialog
          title="공고를 삭제하시겠습니까?"
          onDismiss={() => !isDeleting && setPostingToDelete(null)}
        >
          <p>‘{postingToDelete.title}’ 공고를 삭제합니다.</p>
          {deleteError && (
            <p className="workspace-form-error" role="alert">
              {deleteError}
            </p>
          )}
          <div className="workspace-dialog-actions">
            <CommonButton
              variant="secondary"
              autoFocus
              disabled={isDeleting}
              onClick={() => setPostingToDelete(null)}
            >
              취소
            </CommonButton>
            <CommonButton
              variant="danger"
              className="creator-delete-button"
              loading={isDeleting}
              onClick={confirmDeletion}
            >
              삭제하기
            </CommonButton>
          </div>
        </WorkspaceDialog>
      )}
    </main>
  );
}

export default PostingsPage;
