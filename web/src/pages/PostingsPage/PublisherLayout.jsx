// 공고자 하위 라우트와 현재 경로를 읽는 라우터 훅을 불러온다.
import { Outlet, useLocation, useOutletContext } from "react-router-dom";
// 공통 버튼을 불러온다.
import CommonButton from "../../components/Button/Button";

function PublisherLayout() {
  // 부모 WorkspaceLayout에서 공통 상태와 모드 전환 함수를 받는다.
  const context = useOutletContext();
  // 모드 전환 후 돌아갈 현재 경로를 읽는다.
  const { pathname } = useLocation();

  // 사용자 모드에서 공고자 경로에 접근하면 전환 안내 화면을 표시한다.
  if (context.workspace.mode !== 'publisher') {
    return (
      <main className="creator-page">
        <h1>공고 관리</h1>
        <p className="creator-description">공고자 모드에서 공고를 등록하고 지원서를 심사할 수 있어요.</p>
        {/* 버튼을 누르면 현재 경로를 목적지로 저장하고 공고자 모드 전환을 요청한다. */}
        <CommonButton className="creator-primary" onClick={() => context.requestPublisherMode(pathname)}>
          공고자 모드로 전환
        </CommonButton>
      </main>
    );
  }

  // 공고자 모드라면 실제 공고 관리 하위 페이지를 렌더링한다.
  return <Outlet context={context} />;
}

export default PublisherLayout;
