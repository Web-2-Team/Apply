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
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return `local-${hex.join("")}`;
}

export function localDate(days = 0) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function daysUntil(deadline) {
  const millisecondsPerDay = 86_400_000;
  return Math.round(
    (Date.parse(deadline) - Date.parse(localDate())) / millisecondsPerDay,
  );
}

export function isRecruiting(project) {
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
  if (!isRecruiting(project)) return "모집 마감";
  const days = daysUntil(project.deadline);
  return days === 0 ? "D-Day" : `D-${days}`;
}

export function getProjectCategories(project) {
  if (Array.isArray(project.categories)) return project.categories;
  return project.category ? [project.category] : [];
}

export function getProjectRoles(project) {
  if (Array.isArray(project.roles)) return project.roles;
  // 역할 목록이 없던 시기에 저장한 공고는 대표 역할 하나로 복원한다.
  const title = project.roleTitle ?? project.category;
  if (title === undefined && project.members === undefined) return [];
  return [{ id: "default", title: title ?? "", members: project.members ?? 1 }];
}

export function loadWorkspace(accountStorageKey) {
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
  try {
    localStorage.setItem(accountStorageKey, JSON.stringify(workspace));
    return true;
  } catch {
    return false;
  }
}

export function toggleSavedProject(workspace, projectId) {
  const { savedProjectIds } = workspace;
  const nextIds = savedProjectIds.includes(projectId)
    ? savedProjectIds.filter((id) => id !== projectId)
    : [projectId, ...savedProjectIds];
  return { ...workspace, savedProjectIds: nextIds };
}
