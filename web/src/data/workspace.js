export const majorChoices = [
  "프론트엔드",
  "백엔드",
  "UI/UX",
  "AI",
  "정보보안",
  "Flutter",
  "안드로이드",
  "iOS",
  "DevOps",
];
export const categories = [...majorChoices, "리서치"];

export const applicationStatuses = {
  review: { label: "검토 중", tone: "review" },
  accepted: { label: "합격", tone: "accepted" },
  rejected: { label: "불합격", tone: "rejected" },
};

export function createLocalId() {
  // 서버에 저장하기 전 브라우저 임시 데이터에 사용할 ID를 만든다.
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return `local-${hex.join("")}`;
}

export function localDate(days = 0) {
  // 오늘 날짜에서 지정한 일수를 더한 YYYY-MM-DD 문자열을 만든다.
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function daysUntil(deadline) {
  // 마감일과 오늘의 날짜 차이를 일수로 계산한다.
  const millisecondsPerDay = 86_400_000;
  return Math.round(
    (Date.parse(deadline) - Date.parse(localDate())) / millisecondsPerDay,
  );
}

export function isRecruiting(project) {
  // 모집 여부와 마감 시각을 함께 확인한다.
  if (!project.recruiting) return false;
  const daysUntilDeadline = daysUntil(project.deadline);
  if (daysUntilDeadline !== 0) return daysUntilDeadline > 0;
  // 마감 시각이 저장되지 않은 공고는 마감일이 끝날 때까지 지원을 받는다.
  if (project.deadlineHour == null) return true;
  const now = new Date();
  const currentSecondsSinceMidnight =
    now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const deadlineSecondsSinceMidnight =
    Number(project.deadlineHour) * 3600 +
    Number(project.deadlineMinute ?? 0) * 60 +
    Number(project.deadlineSecond ?? 0);
  return currentSecondsSinceMidnight < deadlineSecondsSinceMidnight;
}

export function deadlineLabel(project) {
  // 모집 상태에 맞는 D-Day 문구를 반환한다.
  if (!isRecruiting(project)) return "모집 마감";
  const days = daysUntil(project.deadline);
  return days === 0 ? "D-Day" : `D-${days}`;
}

export function getProjectCategories(project) {
  // 카테고리를 항상 배열 형태로 반환한다.
  if (Array.isArray(project.categories)) return project.categories;
  return project.category ? [project.category] : [];
}

export function getProjectRoles(project) {
  // 역할 정보가 없는 이전 공고를 기본 역할로 복원한다.
  if (Array.isArray(project.roles)) return project.roles;
  // 역할 목록이 없던 시기에 저장한 공고는 대표 역할 하나로 복원한다.
  const title = project.roleTitle ?? project.category;
  if (title === undefined && project.members === undefined) return [];
  return [{ id: "default", title: title ?? "", members: project.members ?? 1 }];
}

export function loadWorkspace(accountStorageKey) {
  // 사용자별 localStorage 화면 설정을 읽는다.
  const initialWorkspace = { mode: "applicant", savedProjectIds: [], postingDrafts: {} };

  try {
    const stored = JSON.parse(localStorage.getItem(accountStorageKey));
    if (!stored) return initialWorkspace;

    // 공고와 지원 내역은 서버에서 조회하고 브라우저에는 화면 설정과 초안만 보관한다.
    return {
      mode: stored.mode === "publisher" ? "publisher" : "applicant",
      savedProjectIds: Array.isArray(stored.savedProjectIds)
        ? stored.savedProjectIds.filter((id) => typeof id === "string" && /^[1-9]\d*$/.test(id))
        : [],
      postingDrafts: stored.postingDrafts && typeof stored.postingDrafts === "object"
        ? stored.postingDrafts
        : {},
    };
  } catch {
    return initialWorkspace;
  }
}

export function saveWorkspace(workspace, accountStorageKey) {
  // 화면 설정과 임시 작성 내용을 브라우저에 저장한다.
  try {
    localStorage.setItem(accountStorageKey, JSON.stringify(workspace));
    return true;
  } catch {
    return false;
  }
}

export function toggleSavedProject(workspace, projectId) {
  // 저장한 공고 ID가 있으면 제거하고 없으면 맨 앞에 추가한다.
  const { savedProjectIds } = workspace;
  const nextIds = savedProjectIds.includes(projectId)
    ? savedProjectIds.filter((id) => id !== projectId)
    : [projectId, ...savedProjectIds];
  return { ...workspace, savedProjectIds: nextIds };
}
