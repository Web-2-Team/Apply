// 화면 이동 경로를 한곳에서 관리해 문자열 중복을 줄인다.
export const routes = {
  login: "/",
  signup: "/signup",
  forgotPassword: "/forgot-password",
  projects: "/projects",
  projectDetail: (projectId = ":projectId") => `/projects/${projectId}`,
  applications: "/applications",
  savedProjects: "/saved",
  postings: "/postings",
  newPosting: "/postings/new",
  createdPosting: (projectId = ":projectId") => `/postings/${projectId}`,
  editPosting: (projectId = ":projectId") => `/postings/${projectId}/edit`,
  reviewPosting: (projectId = ":projectId") => `/postings/${projectId}/review`,
  profile: "/profile",
};
