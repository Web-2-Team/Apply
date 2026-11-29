import { useRef, useState } from "react";
import {
  FiChevronRight,
  FiClipboard,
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
import {
  closePosting,
  getProjectCategories,
  isRecruiting,
  localDate,
} from "../../data/workspace";
import { routes } from "../../router/routes";
import "./PostingsPage.styles.css";

const postingStatusLabels = {
  open: "모집 중",
  review: "심사 중",
  closed: "마감",
};

function formatDeadlineTime({ deadlineHour, deadlineMinute, deadlineSecond }) {
  if (deadlineHour == null) return "";
  return [deadlineHour, deadlineMinute ?? "00", deadlineSecond]
    .filter((part) => part != null)
    .join(":");
}

function PostingsPage() {
  const { workspace, setWorkspace, projectApi, projectList, createdList, apiUserId } =
    useOutletContext();
  const navigate = useNavigate();
  const [postingToClose, setPostingToClose] = useState(null);
  const [postingToDelete, setPostingToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const deleteRequestInProgress = useRef(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("recent");
  const [searchParams, setSearchParams] = useSearchParams();
  const searchQuery = searchParams.get("q") ?? "";
  const today = localDate();
  const weekStart = localDate(-6);
  const isLoadingPostings = Boolean(projectApi && createdList.loading);
  const listError = projectApi ? createdList.error : "";
  const managedProjects = projectApi
    ? (createdList.data ?? [])
    : workspace.projects.filter(({ managed }) => managed);

  const postingRows = managedProjects.map((project) => {
    // 서버에서는 상태와 지원자 수를 가져오고, 데모에서는 저장된 지원 내역으로 집계한다.
    if (projectApi) {
      return {
        project,
        postingStatus: project.postingState,
        applications: [],
        applicantCount: project.applicantCount,
        pendingReviewCount: 0,
        recentApplicantCount: 0,
      };
    }

    const applications = workspace.applications.filter(
      ({ projectId }) => projectId === project.id,
    );
    const pendingReviewCount = applications.filter(
      (application) => application.status === "review",
    ).length;
    const recentApplicantCount = applications.filter(
      ({ date }) => date >= weekStart && date <= today,
    ).length;

    let postingStatus = "closed";
    if (isRecruiting(project)) postingStatus = "open";
    else if (pendingReviewCount > 0) postingStatus = "review";

    return {
      project,
      postingStatus,
      applications,
      applicantCount: applications.length,
      pendingReviewCount,
      recentApplicantCount,
    };
  });

  const totalApplicantCount = postingRows.reduce(
    (total, posting) => total + posting.applicantCount,
    0,
  );
  const totalPendingReviews = postingRows.reduce(
    (total, posting) => total + posting.pendingReviewCount,
    0,
  );
  const totalRecentApplicants = postingRows.reduce(
    (total, posting) => total + posting.recentApplicantCount,
    0,
  );
  const openPostingCount = postingRows.filter(
    ({ postingStatus }) => postingStatus === "open",
  ).length;
  const nextPostingToReview = postingRows.find(
    ({ pendingReviewCount }) => pendingReviewCount > 0,
  );

  const canShowList = !isLoadingPostings && !listError;
  const hasAllPostingStatuses =
    !projectApi || postingRows.every(({ postingStatus }) => postingStatus);
  const visiblePostings = postingRows.filter(
    ({ project, postingStatus, applications }) => {
      if (statusFilter !== "all" && postingStatus !== statusFilter) return false;
      const applicantNames = applications.map(({ applicant }) => applicant);
      return matchesProjectSearch(project, searchQuery, applicantNames);
    },
  );

  // 마감일 순서가 선택되지 않으면 서버 목록의 순서를 유지한다.
  if (sortOrder === "deadline") {
    visiblePostings.sort(({ project: first }, { project: second }) => {
      const firstDeadline = `${first.deadline}T${formatDeadlineTime(first)}`;
      const secondDeadline = `${second.deadline}T${formatDeadlineTime(second)}`;
      return firstDeadline.localeCompare(secondDeadline);
    });
  } else if (!projectApi) {
    visiblePostings.sort(({ project: first }, { project: second }) =>
      (second.updatedAt ?? "").localeCompare(first.updatedAt ?? ""),
    );
  }

  function updateSearch(searchText) {
    const nextSearchParams = new URLSearchParams(searchParams);
    if (searchText) nextSearchParams.set("q", searchText);
    else nextSearchParams.delete("q");
    setSearchParams(nextSearchParams, { replace: true });
  }

  async function confirmDeletion() {
    if (deleteRequestInProgress.current) return;
    deleteRequestInProgress.current = true;
    setIsDeleting(true);
    setDeleteError("");
    try {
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
          onClick={() => navigate(routes.newPosting)}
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
            <strong>{postingRows.length}</strong>
            {hasAllPostingStatuses && (
              <small>{openPostingCount}개 모집 중</small>
            )}
          </div>
          {projectApi && (
            <div>
              <span>전체 지원</span>
              <strong>{totalApplicantCount}</strong>
            </div>
          )}
          {!projectApi && (
            <div>
              <span>신규 지원</span>
              <strong>{totalRecentApplicants}</strong>
              <small>전체 {totalApplicantCount}건</small>
            </div>
          )}
          {!projectApi && (
            <div>
              <span>검토 대기</span>
              <strong>{totalPendingReviews}</strong>
              <small>{totalPendingReviews > 0 ? "확인 필요" : "검토 완료"}</small>
            </div>
          )}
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
                  {projectApi ? "기본 순서" : "최근 수정순"}
                </option>
                <option value="deadline">마감 임박순</option>
              </select>
              <input
                type="search"
                maxLength={120}
                value={searchQuery}
                onChange={(event) => updateSearch(event.target.value)}
                aria-label={
                  projectApi ? "내 공고 검색" : "내 공고 또는 지원자 검색"
                }
                placeholder={projectApi ? "공고 검색" : "공고·지원자 검색"}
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
              {visiblePostings.map(({ project, postingStatus, applicantCount }) => (
                <li className="creator-posting-row" key={project.id}>
                  <div className="creator-row-title">
                    <span className="creator-row-icon">
                      <FiFolder aria-hidden="true" />
                    </span>
                    <div>
                      <Link
                        to={
                          projectApi
                            ? routes.createdPosting(project.id)
                            : routes.projectDetail(project.id)
                        }
                      >
                        {project.title}
                      </Link>
                      {projectApi ? (
                        project.description && (
                          <span>{project.description}</span>
                        )
                      ) : (
                        <span>
                          {getProjectCategories(project).join(" · ")} · 모집{" "}
                          {project.members}명
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`creator-posting-state${postingStatus ? ` creator-posting-state--${postingStatus}` : ""}`}
                  >
                    {postingStatusLabels[postingStatus] ?? project.statusLabel}
                  </span>
                  <Link
                    className="creator-secondary creator-row-review"
                    to={routes.reviewPosting(project.id)}
                    aria-label={`${project.title} 지원자 심사`}
                  >
                    {applicantCount}명 지원{" "}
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
                      {projectApi && (
                        <Link to={routes.createdPosting(project.id)}>
                          공고 보기
                        </Link>
                      )}
                      <Link to={routes.reviewPosting(project.id)}>
                        지원자 심사
                      </Link>
                      <Link to={routes.editPosting(project.id)}>공고 수정</Link>
                      {!projectApi && postingStatus === "open" && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.currentTarget.closest("details").open = false;
                            setPostingToClose(project);
                          }}
                        >
                          모집 마감
                        </button>
                      )}
                      {projectApi && (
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
                      )}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          ) : (
            <p className="creator-empty">
              {postingRows.length
                ? "조건에 맞는 공고가 없어요."
                : "등록한 공고가 아직 없어요."}
            </p>
          ))}
      </section>

      {nextPostingToReview && (
        <aside className="creator-review-notice">
          <span>
            <FiClipboard aria-hidden="true" />
          </span>
          <div>
            <strong>지원자 심사가 기다리고 있어요</strong>
            <p>
              {nextPostingToReview.project.title} · 검토 대기{" "}
              {nextPostingToReview.pendingReviewCount}명
            </p>
          </div>
          <Link
            className="creator-secondary"
            to={routes.reviewPosting(nextPostingToReview.project.id)}
          >
            결과 검토하기
          </Link>
        </aside>
      )}

      {postingToClose && (
        <WorkspaceDialog
          title="모집을 마감하시겠습니까?"
          onDismiss={() => setPostingToClose(null)}
        >
          <p>
            {postingToClose.title}의 새 지원을 받지 않아요. 받은 지원서는 계속
            검토할 수 있어요.
          </p>
          <div className="workspace-dialog-actions">
            <CommonButton
              variant="secondary"
              autoFocus
              onClick={() => setPostingToClose(null)}
            >
              취소
            </CommonButton>
            <CommonButton
              onClick={() => {
                setWorkspace((currentWorkspace) =>
                  closePosting(currentWorkspace, postingToClose.id),
                );
                setPostingToClose(null);
              }}
            >
              마감하기
            </CommonButton>
          </div>
        </WorkspaceDialog>
      )}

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
