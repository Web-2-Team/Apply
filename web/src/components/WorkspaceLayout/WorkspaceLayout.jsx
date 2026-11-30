// 레이아웃의 상태, 메모이제이션, 외부 세션 구독에 필요한 훅을 불러온다.
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
// 사이드바와 상단바에서 사용할 아이콘을 불러온다.
import {
  FiBookmark,
  FiBriefcase,
  FiClipboard,
  FiCompass,
  FiSearch,
  FiSettings,
  FiUser,
} from "react-icons/fi";
// 페이지 이동과 현재 경로 확인에 필요한 라우터 기능을 불러온다.
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useMatch,
  useNavigate,
} from "react-router-dom";
// 모드 전환 확인 버튼과 모달을 불러온다.
import CommonButton from "../Button/Button";
import WorkspaceDialog from "../WorkspaceDialog/WorkspaceDialog";
// 백엔드 공고 API 클라이언트 생성 함수를 불러온다.
import { createProjectApi } from "../../data/projectApi";
// 서버 응답을 화면 모델로 변환하는 함수를 불러온다.
import {
  fromAppliedList,
  fromCreatedList,
  fromProjectList,
} from "../../data/projectData";
// 로그인 세션을 읽고 변경을 구독하는 함수를 불러온다.
import {
  getProjectSession,
  projectApiBaseUrl,
  requestSessionRefresh,
  setProjectSession,
  subscribeProjectSession,
} from "../../data/session";
// 비동기 요청 상태를 관리하는 공통 훅을 불러온다.
import useRequest from "../../data/useRequest";
// localStorage 기반 workspace 상태 함수를 불러온다.
import { loadWorkspace, saveWorkspace } from "../../data/workspace";
// 화면 이동 경로 상수를 불러온다.
import { routes } from "../../router/routes";
// 레이아웃 스타일을 불러온다.
import "./WorkspaceLayout.styles.css";

function Workspace({ scope, projectApi, apiUserId }) {
  // 계정별 화면 설정을 localStorage에서 초기화한다.
  const [storedWorkspace, setWorkspace] = useState(() => loadWorkspace(scope));
  // 공개 공고 목록을 요청하는 함수를 계정이 바뀔 때만 다시 만든다.
  const loadPublicProjects = useMemo(() => {
    // 요청 취소 신호를 API에 전달할 수 있는 비동기 함수를 반환한다.
    return async (signal) => {
      // 서버에서 공개 공고 목록을 조회한다.
      const response = await projectApi.list({ signal });
      // 서버 응답을 현재 사용자 기준의 화면 데이터로 변환한다.
      return fromProjectList(response, apiUserId);
    };
  }, [projectApi, apiUserId]);
  // 공개 공고 요청의 데이터와 로딩·오류 상태를 받는다.
  const { data: publicProjects, ...projectList } =
    useRequest(loadPublicProjects);

  // 저장된 workspace 설정과 서버 공고 목록을 합쳐 하위 화면에 전달한다.
  const workspace = { ...storedWorkspace, projects: publicProjects ?? [] };

  // 모드 전환 확인 모달의 상태를 저장한다.
  const [modeSwitch, setModeSwitch] = useState(null);
  // 코드에서 다른 경로로 이동할 때 사용하는 함수를 가져온다.
  const navigate = useNavigate();
  // 현재 경로와 URL 검색 문자열을 읽는다.
  const { pathname, search } = useLocation();
  // 현재 공고 관리 하위 경로인지 확인한다.
  const onPostings = Boolean(useMatch(`${routes.postings}/*`));
  // 현재 내 지원 현황 경로인지 확인한다.
  const onApplications = Boolean(useMatch(routes.applications));
  // 현재 프로젝트 상세 경로인지 확인한다.
  const onProjectDetail = Boolean(useMatch(routes.projectDetail()));
  // 상세 화면에서도 내 지원 내역을 조회해 중복 지원을 막는다.
  const needsApplicationHistory = onApplications || onProjectDetail;
  // 공고 관리 화면에서만 내가 만든 공고를 조회하도록 요청 함수를 만든다.
  const loadCreatedProjects = useMemo(() => {
    // 공고 관리 화면이 아니면 요청 자체를 만들지 않는다.
    if (!onPostings) return null;
    // 내가 작성한 공고 목록을 서버에서 읽고 화면 데이터로 변환한다.
    return async (signal) =>
      fromCreatedList(await projectApi.listCreated({ signal }));
  }, [projectApi, onPostings]);
  // 지원 현황이나 상세 화면에서만 내 지원 목록을 조회하도록 요청 함수를 만든다.
  const loadApplicationHistory = useMemo(() => {
    // 필요하지 않은 화면이나 비로그인 상세 화면에서는 요청하지 않는다.
    if (!needsApplicationHistory || (!apiUserId && !onApplications))
      return null;
    // 서버에서 지원 목록을 읽고 화면 데이터로 변환한다.
    return async (signal) =>
      fromAppliedList(await projectApi.listApplied({ signal }));
  }, [projectApi, apiUserId, needsApplicationHistory, onApplications]);
  // 내가 만든 공고 요청을 실행하고 상태를 저장한다.
  const createdList = useRequest(loadCreatedProjects);
  // 내가 지원한 공고 요청을 실행하고 상태를 저장한다.
  const applicationList = useRequest(loadApplicationHistory);
  // workspace 모드 값으로 공고자 모드 여부를 계산한다.
  const isPublisher = workspace.mode === "publisher";
  // 현재 URL에서 검색어를 읽는다.
  const searchQuery = new URLSearchParams(search).get("q") ?? "";
  // 로그인한 사용자일 때만 프로필 조회 함수를 만든다.
  const loadProfile = useMemo(
    // 사용자 ID가 있으면 프로필 API를 호출하고 없으면 요청을 생략한다.
    () => (apiUserId ? (signal) => projectApi.readProfile({ signal }) : null),
    [projectApi, apiUserId],
  );
  // 프로필 조회 결과와 요청 상태를 받는다.
  const { data: profile, ...profileRequest } = useRequest(loadProfile);
  // 프로필 이름이 없을 때 사용할 로그인 상태별 기본 이름을 정한다.
  const name = profile?.name ?? (apiUserId ? "사용자" : "게스트");

  useEffect(() => {
    // workspace 상태가 바뀔 때마다 계정별 localStorage에 저장한다.
    saveWorkspace(storedWorkspace, scope);
  }, [storedWorkspace, scope]);

  function savePostingDraft(draftKey, draft) {
    // 기존 임시 저장본에 현재 작성 내용을 추가해 저장한다.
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
    // 공고자 모드 전환 후 이동할 목적지를 함께 저장한다.
    setModeSwitch({ mode: "publisher", destination });

  function openProjects(event) {
    // 이미 사용자 모드라면 기본 링크 이동을 그대로 허용한다.
    if (!isPublisher) return;
    // 공고자 모드에서는 즉시 이동하지 않고 전환 확인 모달을 연다.
    event.preventDefault();
    setModeSwitch({ mode: "applicant", destination: routes.projects });
  }

  function changeMode() {
    // 모달에서 선택한 모드와 이동 목적지를 읽는다.
    const { mode, destination } = modeSwitch;
    // workspace 모드 값을 변경한다.
    setWorkspace((current) => ({ ...current, mode }));
    // 모드 전환 모달을 닫는다.
    setModeSwitch(null);
    // 목적지가 현재 화면과 다를 때만 이동한다.
    if (destination && destination !== pathname) navigate(destination);
  }

  function submitSearch(event) {
    // 브라우저의 기본 폼 새로고침을 막는다.
    event.preventDefault();
    // 검색 폼에서 입력한 값을 읽고 앞뒤 공백을 제거한다.
    const query = new FormData(event.currentTarget).get("q").trim();
    // 현재 모드에 맞는 목록 화면으로 검색어와 함께 이동한다.
    navigate({
      pathname: isPublisher ? routes.postings : routes.projects,
      search: query ? new URLSearchParams({ q: query }).toString() : "",
    });
  }

  return (
    // 사이드바, 상단바, 하위 라우트, 모드 전환 모달을 포함한 전체 레이아웃이다.
    <div className="workspace-layout">
      {/* 고정 메뉴와 현재 사용자 정보를 표시하는 사이드바다. */}
      <aside className="workspace-sidebar">
        {/* 로고를 누르면 프로젝트 찾기로 이동하거나 모드 전환을 요청한다. */}
        <Link
          className="workspace-logo"
          to={routes.projects}
          aria-label="Apply 프로젝트 찾기"
          aria-haspopup={isPublisher ? "dialog" : undefined}
          onClick={openProjects}
        >
          <img src="/assets/apply-logo.svg" alt="Apply" />
        </Link>

        {/* 화면별 고정 네비게이션 메뉴다. */}
        <nav aria-label="주 메뉴">
          <p className="workspace-nav-heading">WORKSPACE</p>
          {/* 사용자 모드의 프로젝트 찾기 메뉴다. */}
          <NavLink
            className="workspace-nav-item"
            to={routes.projects}
            aria-haspopup={isPublisher ? "dialog" : undefined}
            onClick={openProjects}
          >
            <FiCompass className="workspace-icon" aria-hidden="true" />
            프로젝트 찾기
          </NavLink>
          {/* 내가 지원한 공고 목록으로 이동하는 메뉴다. */}
          <NavLink className="workspace-nav-item" to={routes.applications}>
            <FiClipboard className="workspace-icon" aria-hidden="true" />내 지원
            현황
          </NavLink>
          {/* localStorage에 저장한 공고 목록으로 이동하는 메뉴다. */}
          <NavLink className="workspace-nav-item" to={routes.savedProjects}>
            <FiBookmark className="workspace-icon" aria-hidden="true" />
            저장한 공고
          </NavLink>
          {/* 공고 관리 메뉴는 사용자 모드에서 전환 확인을 먼저 표시한다. */}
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

          {/* 개인 작업 메뉴 영역의 제목이다. */}
          <p className="workspace-nav-heading workspace-personal-heading">
            내 작업
          </p>
          {/* 사용자 프로필 설정으로 이동하는 메뉴다. */}
          <NavLink className="workspace-nav-item" to={routes.profile}>
            <FiSettings className="workspace-icon" aria-hidden="true" />
            프로필 설정
          </NavLink>
        </nav>

        {/* 사이드바 하단에 현재 사용자 이름과 아이콘을 표시한다. */}
        <div className="workspace-sidebar-user">
          <span className="workspace-avatar" aria-hidden="true">
            <FiUser className="workspace-icon" />
          </span>
          <span className="workspace-profile-name" title={name}>
            {name} · 사용자
          </span>
        </div>
      </aside>

      {/* 실제 페이지 콘텐츠와 상단 검색바를 담는 영역이다. */}
      <div className="workspace-main">
        {/* 검색창과 현재 모드 전환 버튼을 표시하는 상단바다. */}
        <header className="workspace-topbar">
          {/* 검색 제출 시 URL 쿼리를 갱신한다. */}
          <form
            className="workspace-search"
            role="search"
            aria-label="상단 검색"
            onSubmit={submitSearch}
          >
            {/* 검색 아이콘 버튼으로 폼을 제출한다. */}
            <button type="submit" aria-label="검색 실행">
              <FiSearch className="workspace-icon" aria-hidden="true" />
            </button>
            {/* URL에 있는 검색어를 입력창의 초기값으로 표시한다. */}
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
          {/* 현재 모드를 표시하고 클릭 시 모드 전환 모달을 연다. */}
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

        {/* 현재 라우트 화면에 공통 상태와 API를 context로 전달한다. */}
        <Outlet
          context={{
            workspace,
            setWorkspace,
            profile,
            profileRequest,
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

      {/* 모드 전환 요청이 있을 때만 확인 모달을 표시한다. */}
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
            {/* 아니요를 누르면 상태를 바꾸지 않고 모달만 닫는다. */}
            <CommonButton
              variant="secondary"
              autoFocus
              onClick={() => setModeSwitch(null)}
            >
              아니요
            </CommonButton>
            {/* 네를 누르면 workspace 모드와 목적지를 변경한다. */}
            <CommonButton onClick={changeMode}>네</CommonButton>
          </div>
        </WorkspaceDialog>
      )}
    </div>
  );
}

function WorkspaceLayout() {
  // 외부 세션 저장소를 구독해 로그인 상태 변경을 레이아웃에 반영한다.
  const session = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSession,
  );
  // 현재 세션을 사용하는 공고 API 클라이언트를 만든다.
  const projectApi = useMemo(
    () =>
      createProjectApi({
        // 환경변수 또는 현재 origin 기준 API 주소를 사용한다.
        baseUrl: projectApiBaseUrl,
        // 저장 버튼은 해당 화면을 열었을 때의 계정으로 요청한다.
        getSession: () => session,
        // 서버가 인증 실패를 반환하면 같은 세션일 때만 로그아웃 처리한다.
        onUnauthorized: (requestSession) => {
          if (getProjectSession() === requestSession) setProjectSession(null);
        },
        // 서버 세션이 바뀌었으면 현재 화면의 세션 조회를 다시 요청한다.
        onSessionChanged: (requestSession) => {
          if (getProjectSession() === requestSession) requestSessionRefresh();
        },
      }),
    [session],
  );
  // 계정별 workspace 저장 공간을 분리할 고유 키를 만든다.
  const scope = `apply-project-workspace:${projectApiBaseUrl}:${session?.userId ?? "guest"}`;

  // 계정이나 API 클라이언트가 바뀌면 하위 workspace를 새로 마운트한다.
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
