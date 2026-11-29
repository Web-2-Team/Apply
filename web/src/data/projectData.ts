const roleLabels = new Map([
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

function readDeadline(value: unknown) {
  if (typeof value !== "string") throw invalidProjectData();
  const parts =
    /^(\d{4}-\d{2}-\d{2})-([01]\d|2[0-3])$/.exec(value) ??
    /^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/.exec(value);
  if (!parts) throw invalidProjectData();
  const [, deadline, deadlineHour, deadlineMinute, deadlineSecond] = parts;
  return {
    deadline,
    deadlineHour,
    ...(deadlineMinute !== undefined && { deadlineMinute, deadlineSecond }),
  };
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
  id: string,
  userId: string | null,
) {
  if (!isRecord(data) || !Array.isArray(data.project) || !Array.isArray(data.spec))
    throw invalidProjectData();
  const entry = data.project.find(
    (project: unknown) =>
      isRecord(project) && projectIdString(project["project-id"]) === id,
  );
  if (!entry) {
    if (data.project.length === 0) return undefined;
    throw invalidProjectData();
  }

  const project = readProject(entry, userId);
  const roles = data.spec.map((role: unknown) => {
    if (!isRecord(role)) throw invalidProjectData();
    const id = projectIdString(role.id);
    const spec = role["spec-name"];
    const members = role["spec-size"];
    if (
      !id ||
      projectIdString(role["project-id"]) !== project.id ||
      typeof spec !== "string" ||
      !spec.trim() ||
      typeof members !== "number" ||
      !Number.isSafeInteger(members) ||
      members < 1
    ) {
      throw invalidProjectData();
    }
    return { id, title: roleLabels.get(spec) ?? spec, spec, members };
  });

  return {
    ...project,
    roles,
    categories: [
      ...new Set(
        roles.map(({ spec }) => roleLabels.get(spec)).filter((label) => label !== undefined),
      ),
    ],
    members: roles.reduce((total, role) => total + role.members, 0),
  };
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

export function fromCreatedDetail(data: unknown, id: string) {
  if (!Array.isArray(data) || data.length > 1) throw invalidProjectData();
  if (!data.length) return undefined;
  const entry: unknown = data[0];
  if (!isRecord(entry)) throw invalidProjectData();
  const project = readOwnedProject(entry);
  if (
    project.id !== id ||
    typeof entry.desc !== "string" ||
    typeof entry.spec !== "string" ||
    !isRecord(entry.size) ||
    Array.isArray(entry.size)
  ) {
    throw invalidProjectData();
  }

  const roles = Object.entries(entry.size).map(([spec, members]) => {
    if (
      !spec.trim() ||
      typeof members !== "number" ||
      !Number.isSafeInteger(members) ||
      members < 1
    ) {
      throw invalidProjectData();
    }
    return { id: spec, spec, title: roleLabels.get(spec) ?? spec, members };
  });
  return {
    ...project,
    overview: entry.desc,
    categories: entry.spec.trim() ? [roleLabels.get(entry.spec) ?? entry.spec] : [],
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
  const roleEntries = roles.map(({ title, members }): [string, number] => [
    title.trim(),
    members,
  ]);
  if (new Set(roleEntries.map(([spec]) => spec)).size !== roleEntries.length) {
    throw new Error("같은 모집 역할을 한 번만 입력해 주세요.");
  }

  return {
    title,
    subtitle: description,
    desc: overview,
    spec: Object.fromEntries(roleEntries),
    deadline:
      deadlineMinute === undefined && deadlineSecond === undefined
        ? `${deadline}-${deadlineHour}`
        : `${deadline} ${deadlineHour}:${deadlineMinute ?? "00"}:${deadlineSecond ?? "00"}`,
  };
}
