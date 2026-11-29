import { getProjectCategories, getProjectRoles } from "./workspace.js";

export function matchesProjectSearch(project, query, applicantNames = []) {
  // 검색어를 비교하기 전에 공백과 대소문자를 정리한다.
  const terms = query.trim().normalize().toLowerCase();
  if (!terms) return true;

  // 제목·설명·분야·역할·지원자 이름을 검색 대상에 포함한다.
  const searchableText = [
    project.title,
    project.description,
    project.overview,
    ...getProjectCategories(project),
    ...getProjectRoles(project).map(({ title }) => title),
    ...applicantNames,
  ]
    .join(" ")
    .normalize()
    .toLowerCase();

  // 입력한 모든 검색어가 포함된 경우에만 검색 결과로 반환한다.
  return terms.split(/\s+/).every((term) => searchableText.includes(term));
}
