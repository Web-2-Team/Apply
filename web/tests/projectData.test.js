import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fromAppliedList,
  fromCreatedDetail,
  fromCreatedList,
  fromProjectDetail,
  fromProjectList,
  toProjectPayload,
} from "../src/data/projectData.js";
import {
  addApplication,
  createLocalId,
  isRecruiting,
  localDate,
} from "../src/data/workspace.js";

const project = {
  "project-id": 1,
  "user-id": 2,
  title: "제목",
  subtitle: "한 줄 소개",
  desc: "내용",
  deadline: "2030-11-26-08",
};

test("목록 조회는 로그인한 사용자와 공고 소유자를 구분한다", () => {
  const [owned] = fromProjectList([project], "2");
  const [unowned] = fromProjectList([project], "3");
  assert.equal(owned.id, "1");
  assert.equal(owned.description, project.subtitle);
  assert.equal(owned.deadline, "2030-11-26");
  assert.equal(owned.deadlineHour, "08");
  assert.equal(owned.managed, true);
  assert.equal(unowned.managed, false);
  assert.equal(owned.members, undefined);
});

test("상세에서 내려온 역할 코드를 공개된 요청 형태로 다시 보낸다", () => {
  const detail = fromProjectDetail(
    {
      project: [project],
      spec: [
        { id: 1, "project-id": 1, "spec-name": "FE", "spec-size": 2 },
        { id: 2, "project-id": 1, "spec-name": "UI/UX", "spec-size": 1 },
      ],
    },
    "1",
    "2",
  );
  assert.equal(detail.members, 3);
  assert.equal(detail.roles[0].title, "프론트엔드");
  assert.equal(detail.roles[0].spec, "FE");
  assert.deepEqual(
    toProjectPayload({
      ...detail,
      roles: detail.roles.map((role) => ({ ...role, title: role.spec })),
    }),
    {
      title: "제목",
      subtitle: "한 줄 소개",
      desc: "내용",
      major: { FE: 2, "UI/UX": 1 },
      deadline: "2030-11-26-08",
    },
  );
});

test("ISO 마감을 현재 지역 시간으로 표시해도 제목과 역할만 수정하면 마감을 전송하지 않는다", () => {
  const detail = fromCreatedDetail(
    {
      project: [
        {
          ...project,
          title: "UTC 공고",
          deadline: new Date(2030, 10, 26, 17, 37, 45).toISOString(),
          applicant: 0,
        },
      ],
      major: [{ major_id: 3, project_id: 1, major_name: "FE", major_size: 2 }],
    },
    "1",
  );
  assert.equal(detail.deadlineHour, "17");
  assert.equal(detail.deadlineMinute, "37");
  assert.equal(detail.deadlineSecond, "45");
  const edited = {
    ...detail,
    title: "새 제목",
    roles: [{ title: "FE", members: 3 }],
    deadlineMinute: "00",
    deadlineSecond: "00",
  };
  const payload = toProjectPayload(edited, detail);
  assert.equal(Object.hasOwn(payload, "deadline"), false);
  assert.equal(payload.title, "새 제목");
  assert.deepEqual(payload.major, { FE: 3 });
});

test("새 공고나 마감 일시를 변경한 공고에 선택한 시각을 보낸다", () => {
  const detail = fromProjectDetail(
    {
      project: [{ ...project, deadline: "2030-11-26 08:37:45" }],
      spec: [],
    },
    "1",
    "2",
  );
  const edited = {
    ...detail,
    deadlineHour: "11",
    deadlineMinute: "00",
    deadlineSecond: "00",
  };
  assert.equal(toProjectPayload(edited).deadline, "2030-11-26 11:00:00");
  assert.equal(toProjectPayload(edited, detail).deadline, "2030-11-26 11:00:00");
  const newDate = { ...edited, deadline: "2030-11-27", deadlineHour: "08" };
  assert.equal(toProjectPayload(newDate, detail).deadline, "2030-11-27 08:00:00");
});

test("중복 역할이 다른 역할의 인원을 덮어쓰지 못하게 한다", () => {
  assert.throws(
    () =>
      toProjectPayload({
        deadline: "2030-11-26",
        deadlineHour: "23",
        roles: [
          { title: "BE", members: 1 },
          { title: "BE", members: 4 },
        ],
      }),
    /같은 모집 역할/,
  );
});

test("응답에 요청과 다른 공고의 역할이 포함되면 표시하지 않는다", () => {
  assert.throws(
    () =>
      fromProjectDetail(
        {
          project: [project],
          spec: [{ id: 1, "project-id": 3, "spec-name": "BE", "spec-size": 2 }],
        },
        "1",
        "2",
      ),
    /공고 형식/,
  );
  assert.equal(
    fromProjectDetail({ project: [], spec: [] }, "1", "2"),
    undefined,
  );
});

test("서버 공고는 마감 시간부터 닫히고 데모 공고는 날짜 기준으로 유지한다", (context) => {
  context.mock.timers.enable({
    apis: ["Date"],
    now: new Date(2030, 10, 26, 8, 0),
  });
  const posting = { recruiting: true, deadline: localDate() };
  assert.equal(isRecruiting({ ...posting, deadlineHour: "08" }), false);
  assert.equal(isRecruiting({ ...posting, deadlineHour: "09" }), true);
  assert.equal(
    isRecruiting({
      ...posting,
      deadlineHour: "08",
      deadlineMinute: "00",
      deadlineSecond: "01",
    }),
    true,
  );
  assert.equal(isRecruiting(posting), true);
});

test("마감 전에 작성한 데모 지원서는 마감 후 상태에 추가되지 않는다", (context) => {
  context.mock.timers.enable({
    apis: ["Date"],
    now: new Date(2030, 10, 26, 23, 59),
  });
  const posting = {
    id: "1",
    category: "AI",
    recruiting: true,
    deadline: localDate(),
  };
  const workspace = {
    mode: "applicant",
    projects: [posting],
    applications: [],
    profile: { name: "테스트 사용자" },
  };
  const application = {
    projectId: posting.id,
    roleId: "default",
    introduction: "작성한 내용",
  };

  assert.equal(addApplication(workspace, application).applications.length, 1);
  context.mock.timers.setTime(Date.now() + 60_000);
  assert.equal(addApplication(workspace, application), workspace);
  assert.equal(application.introduction, "작성한 내용");
});

test("로컬 식별자는 randomUUID가 없는 환경에서도 생성할 수 있다", (context) => {
  context.mock.method(globalThis.crypto, "randomUUID", () => {
    throw new Error("HTTP에서 사용할 수 없는 기능");
  });
  const id = createLocalId();
  assert.match(id, /^local-[0-9a-f]{32}$/);
  assert.notEqual(createLocalId(), id);
});

const ownedProject = {
  "project-id": 12,
  title: "내 공고",
  subtitle: "한 줄 소개",
  applicant: 0,
  deadline: "2030-11-26 08:37:45",
};

test("내 공고 목록에서 서버 상태, 지원자 수, 마감 시각을 보존한다", () => {
  const [created, other] = fromCreatedList([
    { ...ownedProject, status: "심사 중", applicant: 12 },
    { ...ownedProject, "project-id": 13, status: "공개 대기" },
  ]);
  assert.equal(created.id, "12");
  assert.equal(created.managed, true);
  assert.equal(created.statusLabel, "심사 중");
  assert.equal(created.postingState, "review");
  assert.equal(created.applicantCount, 12);
  assert.equal(created.deadlineMinute, "37");
  assert.equal(created.deadlineSecond, "45");
  assert.equal(other.statusLabel, "공개 대기");
  assert.equal(other.postingState, undefined);
  assert.deepEqual(fromCreatedList([]), []);
});

test("내 공고 상세에서 size를 모집 역할로 변환하고 다른 ID 응답을 거부한다", () => {
  const response = [
    { ...ownedProject, desc: "내용", spec: "UI/UX", size: { FE: 2, BE: 1 } },
  ];
  const result = fromCreatedDetail(response, "12");
  assert.equal(result.overview, "내용");
  assert.equal(result.members, 3);
  assert.deepEqual(result.categories, ["UI/UX"]);
  assert.deepEqual(
    result.roles.map(({ spec, members }) => [spec, members]),
    [
      ["FE", 2],
      ["BE", 1],
    ],
  );
  assert.throws(() => fromCreatedDetail(response, "13"), /공고 형식/);
  assert.equal(fromCreatedDetail([], "12"), undefined);
});

test("신청한 공고는 서버의 합격, 불합격, null을 구분한다", () => {
  const applications = fromAppliedList(
    [true, false, null, 0, 1].map((passed, index) => ({
      "project-id": index + 1,
      title: ownedProject.title,
      deadline: ownedProject.deadline,
      "is-passed": passed,
    })),
  );
  assert.deepEqual(
    applications.map(({ status }) => status),
    ["accepted", "rejected", "review", "rejected", "accepted"],
  );
  assert.equal(applications[0].projectId, "1");
  assert.equal(applications[0].projectTitle, "내 공고");
  assert.equal(applications[0].date, undefined);
  assert.throws(() => fromAppliedList([{ ...ownedProject }]), /공고 형식/);
});

const databaseProject = {
  project_id: 12,
  user_id: 7,
  title: "새 응답의 공고",
  subtitle: "한 줄 소개",
  description: "상세 내용",
  deadline: new Date(2030, 10, 26, 8, 37, 45).toISOString(),
};

test("공개 목록과 상세는 MySQL 필드명과 ISO 마감 시각을 읽는다", () => {
  const [listed] = fromProjectList([databaseProject], "7");
  assert.equal(listed.id, "12");
  assert.equal(listed.managed, true);
  assert.equal(listed.overview, "상세 내용");
  assert.equal(listed.deadline, "2030-11-26");
  assert.equal(listed.deadlineHour, "08");
  assert.equal(listed.deadlineMinute, "37");
  assert.equal(listed.deadlineSecond, "45");

  const row = { major_id: 3, project_id: 12, major_name: "FE", major_size: 2 };
  const response = { project: [databaseProject], major: [row] };
  const detail = fromProjectDetail(response, "12", null);
  assert.equal(detail.managed, false);
  assert.deepEqual(detail.roles, [
    { id: "3", title: "프론트엔드", spec: "FE", members: 2 },
  ]);
  assert.throws(
    () =>
      fromProjectDetail(
        { ...response, major: [{ ...row, project_id: 13 }] },
        "12",
        null,
      ),
    /공고 형식/,
  );
});

test("내 공고 목록과 상세는 새 응답의 지원자 수와 직군을 읽는다", (context) => {
  context.mock.timers.enable({
    apis: ["Date"],
    now: new Date(2030, 10, 26, 8, 37, 44),
  });
  const [listed] = fromCreatedList([{ ...databaseProject, applicant: "3" }]);
  assert.equal(listed.applicantCount, 3);
  assert.equal(listed.postingState, "open");
  context.mock.timers.setTime(Date.now() + 1000);
  const [closed] = fromCreatedList([databaseProject]);
  assert.equal(closed.postingState, "closed");
  assert.equal(closed.applicantCount, undefined);

  const detail = fromCreatedDetail(
    {
      project: [{ ...databaseProject, applicant: 3 }],
      major: [{ project_id: 12, major_name: "BE", major_size: 1 }],
    },
    "12",
  );
  assert.equal(detail.managed, true);
  assert.equal(detail.applicantCount, 3);
  assert.equal(detail.overview, "상세 내용");
  assert.deepEqual(detail.roles, [
    { id: "BE", title: "백엔드", spec: "BE", members: 1 },
  ]);
});

test("신청한 공고의 DB 필드와 미심사 상태를 읽는다", () => {
  const [pending, accepted, rejected] = fromAppliedList(
    [null, 1, 0].map((is_passed, index) => ({
      ...databaseProject,
      project_id: index + 12,
      is_passed,
      major_name: "FE",
    })),
  );
  assert.equal(pending.projectId, "12");
  assert.equal(pending.status, "review");
  assert.equal(pending.role, "프론트엔드");
  assert.equal(accepted.status, "accepted");
  assert.equal(rejected.status, "rejected");
});
