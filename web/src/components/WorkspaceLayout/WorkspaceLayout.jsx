import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  FiBookmark,
  FiBriefcase,
  FiClipboard,
  FiCompass,
  FiSearch,
  FiSettings,
  FiUser,
} from "react-icons/fi";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useMatch,
  useNavigate,
} from "react-router-dom";
import CommonButton from "../Button/Button";
import WorkspaceDialog from "../WorkspaceDialog/WorkspaceDialog";
import { createProjectApi } from "../../data/projectApi";
import {
  fromAppliedList,
  fromCreatedList,
  fromProjectList,
} from "../../data/projectData";
import {
  getProjectSession,
  projectApiBaseUrl,
  requestSessionRefresh,
  setProjectSession,
  subscribeProjectSession,
} from "../../data/session";
import useRequest from "../../data/useRequest";
import {
  getOwnApplications,
  loadWorkspace,
  saveWorkspace,
} from "../../data/workspace";
import { routes } from "../../router/routes";
import "./WorkspaceLayout.styles.css";

function Workspace({ scope, projectApi, apiUserId }) {
  const [storedWorkspace, setWorkspace] = useState(() => loadWorkspace(scope));
  const loadPublicProjects = useMemo(() => {
    if (!projectApi) return null;
    return async (signal) => {
      const response = await projectApi.list({ signal });
      return fromProjectList(response, apiUserId);
    };
  }, [projectApi, apiUserId]);
  const { data: publicProjects, ...projectList } = useRequest(loadPublicProjects);

  // API 모드에서는 브라우저에 남아 있는 데모 공고 대신 서버에서 조회한 공고를 표시한다.
  const workspace = projectApi
    ? { ...storedWorkspace, projects: publicProjects ?? [] }
    : storedWorkspace;

  const [modeSwitch, setModeSwitch] = useState(null);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const onPostings = Boolean(useMatch(`${routes.postings}/*`));
  const onApplications = Boolean(useMatch(routes.applications));
  const onProjectDetail = Boolean(useMatch(routes.projectDetail()));
  // 상세 화면에서도 내 지원 내역을 조회해 중복 지원을 막는다.
  const needsApplicationHistory = onApplications || onProjectDetail;
  const loadCreatedProjects = useMemo(() => {
    if (!projectApi || !onPostings) return null;
    return async (signal) =>
      fromCreatedList(await projectApi.listCreated({ signal }));
  }, [projectApi, onPostings]);
  const loadApplicationHistory = useMemo(() => {
    if (!projectApi || !needsApplicationHistory) return null;
    return async (signal) =>
      fromAppliedList(await projectApi.listApplied({ signal }));
  }, [projectApi, needsApplicationHistory]);
  const createdList = useRequest(loadCreatedProjects);
  const applicationList = useRequest(loadApplicationHistory);
  const isPublisher = workspace.mode === "publisher";
  const searchQuery = new URLSearchParams(search).get("q") ?? "";
  const name = workspace.profile.name;
  const pendingCount = getOwnApplications(workspace).filter(
    ({ status }) => status === "review",
  ).length;

  useEffect(() => {
    if (!projectApi || apiUserId) saveWorkspace(storedWorkspace, scope);
  }, [storedWorkspace, scope, projectApi, apiUserId]);

  function saveProfile(profile) {
    if (projectApi && !apiUserId) return false;
    return persistWorkspace({ ...storedWorkspace, profile });
  }

  function savePostingDraft(draftKey, draft) {
    return persistWorkspace({
      ...storedWorkspace,
      postingDrafts: { ...storedWorkspace.postingDrafts, [draftKey]: draft },
    });
  }

  function persistWorkspace(nextWorkspace) {
    // 브라우저에 저장한 뒤 화면 상태를 바꿔 실패한 저장이 성공처럼 보이지 않게 한다.
    if (!saveWorkspace(nextWorkspace, scope)) return false;
    setWorkspace(nextWorkspace);
    return true;
  }

  const requestPublisherMode = (destination = routes.postings) =>
    setModeSwitch({ mode: "publisher", destination });

  function openProjects(event) {
    if (!isPublisher) return;
    event.preventDefault();
    setModeSwitch({ mode: "applicant", destination: routes.projects });
  }

  function changeMode() {
    const { mode, destination } = modeSwitch;
    setWorkspace((current) => ({ ...current, mode }));
    setModeSwitch(null);
    if (destination && destination !== pathname) navigate(destination);
  }

  function submitSearch(event) {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get("q").trim();
    navigate({
      pathname: isPublisher ? routes.postings : routes.projects,
      search: query ? new URLSearchParams({ q: query }).toString() : "",
    });
  }

  return (
    <div className="workspace-layout">
      <aside className="workspace-sidebar">
        <Link
          className="workspace-logo"
          to={routes.projects}
          aria-label="Apply 프로젝트 찾기"
          aria-haspopup={isPublisher ? "dialog" : undefined}
          onClick={openProjects}
        >
          <img src="/assets/apply-logo.svg" alt="Apply" />
        </Link>

        <nav aria-label="주 메뉴">
          <p className="workspace-nav-heading">WORKSPACE</p>
          <NavLink
            className="workspace-nav-item"
            to={routes.projects}
            aria-haspopup={isPublisher ? "dialog" : undefined}
            onClick={openProjects}
          >
            <FiCompass className="workspace-icon" aria-hidden="true" />
            프로젝트 찾기
          </NavLink>
          <NavLink className="workspace-nav-item" to={routes.applications}>
            <FiClipboard className="workspace-icon" aria-hidden="true" />내 지원
            현황{" "}
            {!projectApi && (
              <span className="workspace-nav-count">{pendingCount}</span>
            )}
          </NavLink>
          <NavLink className="workspace-nav-item" to={routes.savedProjects}>
            <FiBookmark className="workspace-icon" aria-hidden="true" />
            저장한 공고
          </NavLink>
          <NavLink
            className="workspace-nav-item"
            to={routes.postings}
            onClick={(event) => {
              if (isPublisher) return;
              event.preventDefault();
              requestPublisherMode();
            }}
          >
            <FiBriefcase className="workspace-icon" aria-hidden="true" />
            공고 관리
          </NavLink>

          <p className="workspace-nav-heading workspace-personal-heading">
            내 작업
          </p>
          <NavLink className="workspace-nav-item" to={routes.profile}>
            <FiSettings className="workspace-icon" aria-hidden="true" />
            프로필 설정
          </NavLink>
        </nav>

        <div className="workspace-sidebar-user">
          <span className="workspace-avatar" aria-hidden="true">
            <FiUser className="workspace-icon" />
          </span>
          <span className="workspace-profile-name" title={name}>
            {name} · 사용자
          </span>
        </div>
      </aside>

      <div className="workspace-main">
        <header className="workspace-topbar">
          <form
            className="workspace-search"
            role="search"
            aria-label="상단 검색"
            onSubmit={submitSearch}
          >
            <button type="submit" aria-label="검색 실행">
              <FiSearch className="workspace-icon" aria-hidden="true" />
            </button>
            <input
              key={searchQuery}
              type="search"
              name="q"
              defaultValue={searchQuery}
              maxLength={120}
              placeholder={
                isPublisher
                  ? "공고, 지원자 검색"
                  : "프로젝트, 분야, 키워드 검색"
              }
              aria-label={
                isPublisher ? "공고 또는 지원자 검색어" : "프로젝트 검색어"
              }
            />
          </form>
          <button
            type="button"
            className="workspace-user-mode"
            aria-haspopup="dialog"
            onClick={() => {
              if (isPublisher) {
                setModeSwitch({
                  mode: "applicant",
                  destination: onPostings ? routes.projects : undefined,
                });
              } else {
                requestPublisherMode();
              }
            }}
          >
            {isPublisher ? "공고자 모드" : "사용자 모드"}
            <span className="workspace-avatar" aria-hidden="true">
              <FiUser className="workspace-icon" />
            </span>
          </button>
        </header>

        <Outlet
          context={{
            workspace,
            setWorkspace,
            saveProfile,
            savePostingDraft,
            requestPublisherMode,
            openProjects,
            projectApi,
            projectList,
            createdList,
            applicationList,
            apiUserId,
          }}
        />
      </div>

      {modeSwitch && (
        <WorkspaceDialog
          title={
            modeSwitch.mode === "publisher"
              ? "공고자 모드로 바꾸시겠습니까?"
              : "다시 사용자 모드로 바꾸시겠습니까?"
          }
          onDismiss={() => setModeSwitch(null)}
        >
          <div className="workspace-dialog-actions">
            <CommonButton
              variant="secondary"
              autoFocus
              onClick={() => setModeSwitch(null)}
            >
              아니요
            </CommonButton>
            <CommonButton onClick={changeMode}>네</CommonButton>
          </div>
        </WorkspaceDialog>
      )}
    </div>
  );
}

function WorkspaceLayout() {
  const session = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSession,
  );
  const projectApi = useMemo(
    () =>
      projectApiBaseUrl
        ? createProjectApi({
            baseUrl: projectApiBaseUrl,
            // 저장 버튼은 해당 화면을 열었을 때의 계정으로 요청한다.
            getSession: () => session,
            onUnauthorized: (requestSession) => {
              if (getProjectSession() === requestSession) setProjectSession(null);
            },
            onSessionChanged: (requestSession) => {
              if (getProjectSession() === requestSession) requestSessionRefresh();
            },
          })
        : null,
    [session],
  );
  const scope = projectApi
    ? `apply-project-workspace:${projectApiBaseUrl}:${session?.userId ?? "guest"}`
    : undefined;

  return (
    <Workspace
      key={scope}
      scope={scope}
      projectApi={projectApi}
      apiUserId={session?.userId ?? null}
    />
  );
}

export default WorkspaceLayout;
