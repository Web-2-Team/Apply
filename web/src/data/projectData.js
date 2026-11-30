import { isRecruiting } from "./workspace.js";

const roleLabelsByCode = new Map([
  ["FE", "프론트엔드"],
  ["BE", "백엔드"],
]);

function isRecord(value) {
  // 서버에서 받은 값이 일반 객체인지 확인한다.
  return typeof value === "object" && value !== null;
}

export function projectIdString(value) {
  // 숫자 또는 숫자 문자열 ID를 화면에서 사용할 문자열로 통일한다.
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0)
    return String(value);
  return typeof value === "string" && /^[1-9]\d*$/.test(value) ? value : null;
}

function invalidProjectData() {
  // 서버 응답 구조가 예상과 다를 때 사용하는 공통 오류이다.
  return new Error("서버에서 받은 공고 형식을 확인할 수 없어요.");
}

function readDeadline(rawDeadline) {
  // 서버의 날짜 형식을 화면용 날짜와 시간 필드로 분리한다.
  if (typeof rawDeadline !== "string") throw invalidProjectData();

  // MySQL 날짜가 ISO 형식으ㅇ로 전송되면 브라우저의 현지 시각으로 바꾼다.
  const isoDeadlinePattern =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
  if (isoDeadlinePattern.test(rawDeadline)) {
    const date = new Date(rawDeadline);
    if (Number.isNaN(date.getTime())) throw invalidProjectData();
    const twoDigits = (number) => String(number).padStart(2, "0");
    return {
      deadline: `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`,
      deadlineHour: twoDigits(date.getHours()),
      deadlineMinute: twoDigits(date.getMinutes()),
      deadlineSecond: twoDigits(date.getSeconds()),
    };
  }

  // 기존 응답은 시까지만 제공하고 SQL 형식은 분과 초까지 제공한다.
  const hourOnlyMatch = /^(\d{4}-\d{2}-\d{2})-([01]\d|2[0-3])$/.exec(
    rawDeadline,
  );
  if (hourOnlyMatch) {
    const [, deadline, deadlineHour] = hourOnlyMatch;
    return { deadline, deadlineHour };
  }

  const fullTimeMatch =
    /^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/.exec(
      rawDeadline,
    );
  if (!fullTimeMatch) throw invalidProjectData();
  const [, deadline, deadlineHour, deadlineMinute, deadlineSecond] =
    fullTimeMatch;
  return { deadline, deadlineHour, deadlineMinute, deadlineSecond };
}

function readProject(project, userId) {
  // 공고 한 건을 화면 모델로 변환한다.
  if (!isRecord(project)) throw invalidProjectData();
  const id = projectIdString(project.project_id ?? project["project-id"]);
  const ownerId = projectIdString(project.user_id ?? project["user-id"]);
  const overview = project.desc ?? project.description;
  if (
    !id ||
    !ownerId ||
    typeof project.title !== "string" ||
    typeof project.subtitle !== "string" ||
    typeof overview !== "string"
  ) {
    throw invalidProjectData();
  }

  return {
    id,
    title: project.title,
    description: project.subtitle,
    overview,
    ...readDeadline(project.deadline),
    recruiting: true,
    managed: ownerId === userId,
  };
}

export function fromProjectList(data, userId) {
  // 공고 목록 전체를 검증하면서 변환한다.
  if (!Array.isArray(data)) throw invalidProjectData();
  return data.map((project) => readProject(project, userId));
}

function readDetailRows(data, requestedProjectId) {
  // 상세 응답에서 요청한 공고와 모집 직군 행을 꺼낸다.
  const majorRows = data.major ?? data.spec;
  if (!Array.isArray(data.project) || !Array.isArray(majorRows))
    throw invalidProjectData();
  // 빈 목록은 조회 결과 없음으로 처리한다. 목록에 값이 있다면 요청한 공고가 포함되어야 한다.
  if (data.project.length === 0) return undefined;
  const projectEntry = data.project.find(
    (project) =>
      isRecord(project) &&
      projectIdString(project.project_id ?? project["project-id"]) ===
        requestedProjectId,
  );
  if (!isRecord(projectEntry)) throw invalidProjectData();
  return { projectEntry, majorRows };
}

function readMajorRows(majorRows, projectId) {
  // DB의 직군 행을 화면에서 사용할 역할 객체로 변환한다.
  return majorRows.map((roleEntry) => {
    if (!isRecord(roleEntry)) throw invalidProjectData();
    const rawRoleId = roleEntry.major_id ?? roleEntry.id;
    const roleId = projectIdString(rawRoleId);
    const roleProjectId = projectIdString(
      roleEntry.project_id ?? roleEntry["project-id"],
    );
    const roleCode = roleEntry.major_name ?? roleEntry["spec-name"];
    const memberCount = roleEntry.major_size ?? roleEntry["spec-size"];
    if (
      (rawRoleId != null && !roleId) ||
      roleProjectId !== projectId ||
      typeof roleCode !== "string" ||
      !roleCode.trim() ||
      !isValidMemberCount(memberCount)
    ) {
      throw invalidProjectData();
    }
    return {
      id: roleId ?? roleCode,
      title: roleLabelsByCode.get(roleCode) ?? roleCode,
      spec: roleCode,
      members: memberCount,
    };
  });
}

function summarizeRoles(roles) {
  // 역할에서 카테고리와 전체 모집 인원을 계산한다.
  const categoryLabels = roles
    .map(({ spec }) => roleLabelsByCode.get(spec))
    .filter((label) => label !== undefined);

  return {
    roles,
    categories: [...new Set(categoryLabels)],
    members: roles.reduce((total, role) => total + role.members, 0),
  };
}

export function fromProjectDetail(data, requestedProjectId, userId) {
  // 공개 공고 상세 응답을 화면 모델로 조립한다.
  if (!isRecord(data)) throw invalidProjectData();
  const detail = readDetailRows(data, requestedProjectId);
  if (!detail) return undefined;

  const project = readProject(detail.projectEntry, userId);
  return {
    ...project,
    ...summarizeRoles(readMajorRows(detail.majorRows, project.id)),
  };
}

function isValidMemberCount(value) {
  // 모집 인원은 1명 이상의 정수만 허용한다.
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1;
}

const postingStates = new Map([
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

function readOwnedProject(entry) {
  // 공고자 화면에서 사용하는 공고 요약 데이터를 변환한다.
  const id = projectIdString(entry.project_id ?? entry["project-id"]);
  const rawApplicantCount = entry.applicant;
  const applicantCount =
    typeof rawApplicantCount === "string" && /^\d+$/.test(rawApplicantCount)
      ? Number(rawApplicantCount)
      : rawApplicantCount;
  if (
    !id ||
    typeof entry.title !== "string" ||
    typeof entry.subtitle !== "string" ||
    (applicantCount !== undefined &&
      (typeof applicantCount !== "number" ||
        !Number.isSafeInteger(applicantCount) ||
        applicantCount < 0))
  ) {
    throw invalidProjectData();
  }

  return {
    id,
    title: entry.title,
    description: entry.subtitle,
    applicantCount,
    ...readDeadline(entry.deadline),
    managed: true,
  };
}

export function fromCreatedList(data) {
  // 내가 만든 공고 목록을 변환하고 상태 라벨을 정한다.
  if (!Array.isArray(data)) throw invalidProjectData();
  return data.map((entry) => {
    if (!isRecord(entry)) throw invalidProjectData();
    const project = readOwnedProject(entry);
    const statusLabel = entry.status;
    if (statusLabel == null || statusLabel === "") {
      // 서버가 공고 상태를 제공하지 않으면 마감 시각으로 모집 상태를 표시한다.
      const isOpen = isRecruiting({ ...project, recruiting: true });
      const postingState = isOpen ? "open" : "closed";
      return {
        ...project,
        statusLabel: isOpen ? "모집 중" : "모집 마감",
        postingState,
      };
    }
    if (typeof statusLabel !== "string" || !statusLabel.trim())
      throw invalidProjectData();
    const postingState = postingStates.get(
      statusLabel.replace(/\s+/g, "").toLowerCase(),
    );
    return { ...project, statusLabel, postingState };
  });
}

export function fromCreatedDetail(data, requestedProjectId) {
  // 공고자 상세 응답을 역할과 지원자까지 포함한 모델로 변환한다.
  if (isRecord(data) && !Array.isArray(data)) {
    const detail = readDetailRows(data, requestedProjectId);
    if (!detail) return undefined;
    const project = readOwnedProject(detail.projectEntry);
    const overview =
      detail.projectEntry.desc ?? detail.projectEntry.description;
    if (typeof overview !== "string") throw invalidProjectData();
    return {
      ...project,
      overview,
      ...summarizeRoles(readMajorRows(detail.majorRows, project.id)),
      applicants: readApplicants(data.applicants),
    };
  }

  if (!Array.isArray(data) || data.length > 1) throw invalidProjectData();
  if (!data.length) return undefined;
  const entry = data[0];
  if (!isRecord(entry)) throw invalidProjectData();
  const project = readOwnedProject(entry);
  const {
    desc: overview,
    spec: categoryCode,
    size: memberCountsByRole,
  } = entry;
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

const applicationStates = new Map([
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

function readApplicants(rows = []) {
  // 서버 지원자 행을 심사 화면용 지원자 객체로 변환한다.
  if (!Array.isArray(rows)) throw invalidProjectData();
  return rows.map((row) => {
    const id = projectIdString(row?.apply_project_id);
    const userId = projectIdString(row?.user_id);
    const status = applicationStates.get(row?.is_passed);
    if (
      !id ||
      !userId ||
      !status ||
      typeof row.name !== "string" ||
      typeof row.major_name !== "string"
    ) {
      throw invalidProjectData();
    }
    return {
      id,
      userId,
      applicant: row.name,
      role: roleLabelsByCode.get(row.major_name) ?? row.major_name,
      status,
    };
  });
}

export function fromAppliedList(data) {
  // 내가 지원한 공고 목록을 지원 상태와 함께 변환한다.
  if (!Array.isArray(data)) throw invalidProjectData();
  return data.map((entry) => {
    if (!isRecord(entry)) throw invalidProjectData();
    const id = projectIdString(entry.project_id ?? entry["project-id"]);
    const status = applicationStates.get(
      "is_passed" in entry ? entry.is_passed : entry["is-passed"],
    );
    if (!id || !status || typeof entry.title !== "string")
      throw invalidProjectData();
    const roleCode = entry.major_name;
    return {
      id,
      projectId: id,
      projectTitle: entry.title,
      ...readDeadline(entry.deadline),
      status,
      ...(typeof roleCode === "string" && roleCode.trim()
        ? { role: roleLabelsByCode.get(roleCode) ?? roleCode }
        : {}),
    };
  });
}

export function toProjectPayload(posting, original) {
  // 편집 화면 상태를 서버가 받는 공고 본문으로 변환한다.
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
  const memberCountEntries = roles.map(({ title, members }) => [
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
  // 날짜와 시간이 같으면 DB의 원래 마감 시각을 보존한다.
  const deadlineChanged =
    !original ||
    deadline !== original.deadline ||
    deadlineHour !== original.deadlineHour;

  return {
    title,
    subtitle: description,
    desc: overview,
    major: Object.fromEntries(memberCountEntries),
    ...(deadlineChanged && { deadline: deadlineForRequest }),
  };
}
