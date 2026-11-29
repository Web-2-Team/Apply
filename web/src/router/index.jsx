// 라우터 생성 함수와 잘못된 주소 리다이렉트를 불러온다.
import { createBrowserRouter, Navigate } from "react-router-dom";
import WorkspaceLayout from "../components/WorkspaceLayout/WorkspaceLayout";
import ApplicationsPage from "../pages/ApplicationsPage/ApplicationsPage";
import ProjectDetailPage from "../pages/ProjectDetailPage/ProjectDetailPage";
import PostingsPage from "../pages/PostingsPage/PostingsPage";
import PublisherLayout from "../pages/PostingsPage/PublisherLayout";
import PostingEditorPage from "../pages/PostingEditorPage/PostingEditorPage";
import ApplicantReviewPage from "../pages/ApplicantReviewPage/ApplicantReviewPage";
import ProfilePage from "../pages/ProfilePage/ProfilePage";
import ProjectsPage from "../pages/ProjectsPage/ProjectsPage";
import SavedProjectsPage from "../pages/SavedProjectsPage/SavedProjectsPage";
import SignupPage from "../pages/SignupPage/Signup";
import LoginPage from "../pages/loginPage/Login";
import ForgotPasswordPage from "../pages/loginPage/ForgotPasswordPage";
import { routes } from "./routes";

// 인증 화면과 공통 레이아웃 하위 화면을 URL에 연결한다.
export const router = createBrowserRouter([
  { path: routes.login, element: <LoginPage /> },
  { path: routes.signup, element: <SignupPage /> },
  { path: routes.forgotPassword, element: <ForgotPasswordPage /> },
  {
    element: <WorkspaceLayout />,
    children: [
      { path: routes.projects, element: <ProjectsPage /> },
      { path: routes.projectDetail(), element: <ProjectDetailPage /> },
      { path: routes.applications, element: <ApplicationsPage /> },
      { path: routes.savedProjects, element: <SavedProjectsPage /> },
      {
        element: <PublisherLayout />,
        children: [
          { path: routes.postings, element: <PostingsPage /> },
          { path: routes.newPosting, element: <PostingEditorPage /> },
          {
            path: routes.createdPosting(),
            element: <ProjectDetailPage owned />,
          },
          { path: routes.editPosting(), element: <PostingEditorPage /> },
          { path: routes.reviewPosting(), element: <ApplicantReviewPage /> },
        ],
      },
      { path: routes.profile, element: <ProfilePage /> },
    ],
  },
  // 정의되지 않은 주소는 프로젝트 목록으로 보낸다.
  { path: "*", element: <Navigate to={routes.projects} replace /> },
]);
