const roleLabelsByCode = new Map([
  ["FE", "프론트엔드"],
  ["BE", "백엔드"],
]);

type PostingState = "open" | "review" | "closed";
type ApplicationState = "review" | "accepted" | "rejected";

type PostingInput = {
  title: string;
  description: string;
  overview: string;
  deadline: string;
  deadlineHour: string;
  deadlineMinute?: string;
  deadlineSecond?: string;
  roles: { title: string; members: number }[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function projectIdString(value: unknown) {
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0)
    return String(value);
  return typeof value === "string" && /^[1-9]\d*$/.test(value) ? value : null;
}

function invalidProjectData() {
  return new Error("서버에서 받은 공고 형식을 확인할 수 없어요.");
}

function readDeadline(rawDeadline: unknown) {
  if (typeof rawDeadline !== "string") throw invalidProjectData();

  // 기존 응답은 시까지만 제공하고 새 응답은 분과 초까지 제공한다.
  const hourOnlyMatch =
    /^(\d{4}-\d{2}-\d{2})-([01]\d|2[0-3])$/.exec(rawDeadline);
  if (hourOnlyMatch) {
    const [, deadline, deadlineHour] = hourOnlyMatch;
    return { deadline, deadlineHour };
  }

  const fullTimeMatch =
    /^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/.exec(rawDeadline);
  if (!fullTimeMatch) throw invalidProjectData();
  const [, deadline, deadlineHour, deadlineMinute, deadlineSecond] = fullTimeMatch;
  return { deadline, deadlineHour, deadlineMinute, deadlineSecond };
}

function readProject(project: unknown, userId: string | null) {
  if (!isRecord(project)) throw invalidProjectData();
  const id = projectIdString(project["project-id"]);
  const ownerId = projectIdString(project["user-id"]);
  if (
    !id ||
    !ownerId ||
    typeof project.title !== "string" ||
    typeof project.subtitle !== "string" ||
    typeof project.desc !== "string"
  ) {
    throw invalidProjectData();
  }

  return {
    id,
    title: project.title,
    description: project.subtitle,
    overview: project.desc,
    ...readDeadline(project.deadline),
    recruiting: true,
    managed: ownerId === userId,
  };
}

export function fromProjectList(data: unknown, userId: string | null) {
  if (!Array.isArray(data)) throw invalidProjectData();
  return data.map((project) => readProject(project, userId));
}

export function fromProjectDetail(
  data: unknown,
  requestedProjectId: string,
  userId: string | null,
) {
  if (!isRecord(data) || !Array.isArray(data.project) || !Array.isArray(data.spec)) {
    throw invalidProjectData();
  }

  // 빈 목록은 조회 결과 없음으로 처리한다. 목록에 값이 있다면 요청한 공고가 포함되어야 한다.
  if (data.project.length === 0) return undefined;
  const projectEntry = data.project.find(
    (project: unknown) =>
      isRecord(project) &&
      projectIdString(project["project-id"]) === requestedProjectId,
  );
  if (!projectEntry) throw invalidProjectData();

  const project = readProject(projectEntry, userId);
  const roles = data.spec.map((roleEntry: unknown) => {
    if (!isRecord(roleEntry)) throw invalidProjectData();
    const roleId = projectIdString(roleEntry.id);
    const roleProjectId = projectIdString(roleEntry["project-id"]);
    const roleCode = roleEntry["spec-name"];
    const memberCount = roleEntry["spec-size"];
    if (
      !roleId ||
      roleProjectId !== project.id ||
      typeof roleCode !== "string" ||
      !roleCode.trim() ||
      !isValidMemberCount(memberCount)
    ) {
      throw invalidProjectData();
    }
    return {
      id: roleId,
      title: roleLabelsByCode.get(roleCode) ?? roleCode,
      spec: roleCode,
      members: memberCount,
    };
  });
  const categoryLabels = roles
    .map(({ spec }) => roleLabelsByCode.get(spec))
    .filter((label) => label !== undefined);

  return {
    ...project,
    roles,
    categories: [...new Set(categoryLabels)],
    members: roles.reduce((total, role) => total + role.members, 0),
  };
}

function isValidMemberCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1;
}

const postingStates = new Map<string, PostingState>([
  ["open", "open"],
  ["recruiting", "open"],
  ["모집중", "open"],
  ["review", "review"],
  ["심사중", "review"],
  ["검토중", "review"],
  ["closed", "closed"],
  ["마감", "closed"],
  ["모집마감", "closed"],
]);

function readOwnedProject(entry: Record<string, unknown>) {
  const id = projectIdString(entry["project-id"]);
  if (
    !id ||
    typeof entry.title !== "string" ||
    typeof entry.subtitle !== "string" ||
    typeof entry.applicant !== "number" ||
    !Number.isSafeInteger(entry.applicant) ||
    entry.applicant < 0
  ) {
    throw invalidProjectData();
  }

  return {
    id,
    title: entry.title,
    description: entry.subtitle,
    applicantCount: entry.applicant,
    ...readDeadline(entry.deadline),
    managed: true,
  };
}

export function fromCreatedList(data: unknown) {
  if (!Array.isArray(data)) throw invalidProjectData();
  return data.map((entry: unknown) => {
    if (!isRecord(entry)) throw invalidProjectData();
    const project = readOwnedProject(entry);
    const statusLabel = entry.status;
    if (typeof statusLabel !== "string" || !statusLabel.trim()) throw invalidProjectData();
    const postingState = postingStates.get(
      statusLabel.replace(/\s+/g, "").toLowerCase(),
    );
    return { ...project, statusLabel, postingState };
  });
}

export function fromCreatedDetail(data: unknown, requestedProjectId: string) {
  if (!Array.isArray(data) || data.length > 1) throw invalidProjectData();
  if (!data.length) return undefined;
  const entry: unknown = data[0];
  if (!isRecord(entry)) throw invalidProjectData();
  const project = readOwnedProject(entry);
  const { desc: overview, spec: categoryCode, size: memberCountsByRole } = entry;
  if (
    project.id !== requestedProjectId ||
    typeof overview !== "string" ||
    typeof categoryCode !== "string" ||
    !isRecord(memberCountsByRole) ||
    Array.isArray(memberCountsByRole)
  ) {
    throw invalidProjectData();
  }

  // 공고 관리 응답의 역할별 모집 인원을 화면에서 쓰는 역할 목록으로 바꾼다.
  const roles = Object.entries(memberCountsByRole).map(
    ([roleCode, memberCount]) => {
      if (!roleCode.trim() || !isValidMemberCount(memberCount)) {
        throw invalidProjectData();
      }
      return {
        id: roleCode,
        spec: roleCode,
        title: roleLabelsByCode.get(roleCode) ?? roleCode,
        members: memberCount,
      };
    },
  );
  const categoryLabel = roleLabelsByCode.get(categoryCode) ?? categoryCode;
  return {
    ...project,
    overview,
    categories: categoryCode.trim() ? [categoryLabel] : [],
    roles,
    members: roles.reduce((total, role) => total + role.members, 0),
  };
}

const applicationStates = new Map<unknown, ApplicationState>([
  [null, "review"],
  [true, "accepted"],
  [1, "accepted"],
  ["1", "accepted"],
  ["true", "accepted"],
  ["합격", "accepted"],
  [false, "rejected"],
  [0, "rejected"],
  ["0", "rejected"],
  ["false", "rejected"],
  ["불합격", "rejected"],
]);

export function fromAppliedList(data: unknown) {
  if (!Array.isArray(data)) throw invalidProjectData();
  return data.map((entry: unknown) => {
    if (!isRecord(entry)) throw invalidProjectData();
    const id = projectIdString(entry["project-id"]);
    const status = applicationStates.get(entry["is-passed"]);
    if (!id || !status || typeof entry.title !== "string") throw invalidProjectData();
    return {
      id,
      projectId: id,
      projectTitle: entry.title,
      ...readDeadline(entry.deadline),
      status,
    };
  });
}

export function toProjectPayload(posting: PostingInput) {
  const {
    title,
    description,
    overview,
    deadline,
    deadlineHour,
    deadlineMinute,
    deadlineSecond,
    roles,
  } = posting;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(deadline) ||
    !/^([01]\d|2[0-3])$/.test(deadlineHour) ||
    (deadlineMinute !== undefined && !/^[0-5]\d$/.test(deadlineMinute)) ||
    (deadlineSecond !== undefined && !/^[0-5]\d$/.test(deadlineSecond))
  ) {
    throw new Error("지원 마감 날짜와 시간을 선택해 주세요.");
  }
  const memberCountEntries = roles.map(({ title, members }): [string, number] => [
    title.trim(),
    members,
  ]);
  const uniqueRoleCodes = new Set(
    memberCountEntries.map(([roleCode]) => roleCode),
  );
  // 같은 역할이 있으면 객체로 바꿀 때 앞의 모집 인원이 덮어써지므로 저장을 중단한다.
  if (uniqueRoleCodes.size !== memberCountEntries.length) {
    throw new Error("같은 모집 역할을 한 번만 입력해 주세요.");
  }

  const hasMinuteOrSecond =
    deadlineMinute !== undefined || deadlineSecond !== undefined;
  const deadlineForRequest = hasMinuteOrSecond
    ? `${deadline} ${deadlineHour}:${deadlineMinute ?? "00"}:${deadlineSecond ?? "00"}`
    : `${deadline}-${deadlineHour}`;

  return {
    title,
    subtitle: description,
    desc: overview,
    spec: Object.fromEntries(memberCountEntries),
    deadline: deadlineForRequest,
  };
}
