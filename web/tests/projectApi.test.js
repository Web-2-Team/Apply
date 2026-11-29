import assert from "node:assert/strict";
import test from "node:test";
import { createProjectApi, ProjectApiError } from "../src/data/projectApi.js";

const baseUrl = "https://api.example.test/v1";
const session = { userId: "7" };
const posting = {
  title: "제목",
  subtitle: "한 줄 소개",
  desc: "내용",
  major: { FE: 2, BE: 1 },
  deadline: "2026-11-30-18",
};
const project = { "project-id": 1, "user-id": 7, title: posting.title };
const detail = {
  project: [project],
  spec: [{ id: 1, "project-id": 1, "spec-name": "FE", "spec-size": 2 }],
};

test("명세의 공고 요청 7개를 전송한다", async (t) => {
  const { signal } = new AbortController();
  const cases = [
    {
      call: (api) => api.list({ signal }),
      method: "GET",
      path: "/read",
      signal,
      result: [project],
    },
    {
      call: (api) => api.read(1, { signal }),
      method: "GET",
      path: "/read/1",
      signal,
      result: detail,
    },
    {
      call: (api) => api.create({ ...posting, userId: "99" }),
      method: "POST",
      path: "/create",
      body: posting,
    },
    {
      call: (api) => api.update(1, posting),
      method: "PUT",
      path: "/update/1",
      body: posting,
    },
    { call: (api) => api.remove(1), method: "DELETE", path: "/delete/1" },
    {
      call: (api) => api.apply(1, "UI/UX +"),
      method: "POST",
      path: "/apply/1?major=UI%2FUX+%2B",
    },
    {
      call: (api) => api.decide(1, "9223372036854775807", false),
      method: "PATCH",
      path: "/pass/1/9223372036854775807?pass=false",
    },
    {
      call: (api) => api.decide(1, 7, true),
      method: "PATCH",
      path: "/pass/1/7?pass=true",
    },
  ];

  for (const row of cases) {
    await t.test(`${row.method} ${row.path}`, async () => {
      const fetcher = t.mock.fn(() =>
        row.result
          ? Response.json(row.result, {
              status: row.path === "/read" ? 200 : 201,
            })
          : new Response(null, { status: 201 }),
      );
      const api = createProjectApi({
        baseUrl: `${baseUrl}/`,
        getSession: () => session,
        fetcher,
      });

      assert.deepEqual(await row.call(api), row.result);
      assert.equal(fetcher.mock.callCount(), 1);

      const [url, request] = fetcher.mock.calls[0].arguments;
      assert.equal(url, `${baseUrl}/project${row.path}`);
      assert.equal(request.method, row.method);
      assert.equal(request.credentials, "include");
      assert.equal(request.headers.Authorization, undefined);
      assert.equal(
        request.headers["X-Expected-User-Id"],
        row.method === "GET" ? undefined : session.userId,
      );
      assert.equal(request.headers.Accept, "application/json");
      assert.equal(request.signal, row.signal);
      if (row.body) {
        assert.equal(request.headers["Content-Type"], "application/json");
        assert.deepEqual(JSON.parse(request.body), row.body);
      } else {
        assert.equal(request.headers["Content-Type"], undefined);
        assert.equal(request.body, undefined);
      }
    });
  }
});

test("공개 조회는 세션 없이 전송하고 쓰기 요청은 로그인한 사용자를 요구한다", async (t) => {
  let currentSession;
  const fetcher = t.mock.fn(() => Response.json([]));
  const api = createProjectApi({ getSession: () => currentSession, fetcher });

  const authError = {
    name: "ProjectApiError",
    status: 401,
    code: "AUTH_REQUIRED",
  };
  const writes = [
    () => api.create(posting),
    () => api.update(1, posting),
    () => api.remove(1),
    () => api.apply(1, "FE"),
    () => api.decide(1, 7, false),
  ];
  for (const write of writes) await assert.rejects(write(), authError);
  assert.equal(fetcher.mock.callCount(), 0);

  await api.list();
  await api.read(1);
  assert.deepEqual(
    fetcher.mock.calls.map(({ arguments: [url, request] }) => [
      url,
      request.credentials,
    ]),
    [
      ["/project/read", "include"],
      ["/project/read/1", "include"],
    ],
  );

  const userId = "9223372036854775807";
  currentSession = { userId };
  await api.apply(1, "FE");
  currentSession = { userId: "8" };
  await api.create(posting);
  assert.deepEqual(
    fetcher.mock.calls
      .slice(2)
      .map(({ arguments: [, request] }) => [
        request.credentials,
        request.body,
      ]),
    [
      ["include", undefined],
      ["include", JSON.stringify(posting)],
    ],
  );

  currentSession = { userId: "demo-user" };
  await assert.rejects(api.create({ ...posting, userId: "7" }), authError);
  await assert.rejects(api.apply(1, "FE"), authError);
  assert.equal(fetcher.mock.callCount(), 4);
});

test("서버 실패 상태와 업무별 안내를 전달한다", async () => {
  let status = 400;
  const api = createProjectApi({
    getSession: () => session,
    fetcher: () => new Response(null, { status }),
  });
  const cases = [
    [400, () => api.apply(1, "FE"), /본인이 작성한 공고에는 지원/],
    [409, () => api.apply(1, "FE"), /이미 지원한 공고/],
    [400, () => api.update(1, posting), /본인이 작성한 공고의 수정/],
    [401, () => api.list(), /로그인/],
    [404, () => api.decide(1, 7, false), /공고 또는 지원자/],
    [500, () => api.remove(1), /서버 오류/],
  ];
  for (const [responseStatus, call, pattern] of cases) {
    status = responseStatus;
    await assert.rejects(call, {
      name: "ProjectApiError",
      status,
      message: pattern,
    });
  }
});

test("서버가 현재 로그인 세션을 거부한 경우에만 만료를 알린다", async (t) => {
  let currentSession = null;
  let changeSession = () => {};
  const expired = t.mock.fn();
  const api = createProjectApi({
    getSession: () => currentSession,
    onUnauthorized: expired,
    fetcher() {
      changeSession();
      return new Response(null, { status: 401 });
    },
  });

  await assert.rejects(api.listCreated(), { code: "AUTH_REQUIRED" });
  assert.equal(expired.mock.callCount(), 0);
  currentSession = session;
  await assert.rejects(api.list(), { code: "AUTH_REQUIRED" });
  assert.equal(expired.mock.callCount(), 0);
  await assert.rejects(api.listCreated(), { code: "AUTH_REQUIRED" });
  assert.deepEqual(expired.mock.calls[0].arguments, [session]);

  changeSession = () => { currentSession = { userId: "8" }; };
  await assert.rejects(api.listCreated(), { code: "AUTH_REQUIRED" });
  assert.equal(expired.mock.callCount(), 1);

  const controller = new AbortController();
  changeSession = () => controller.abort();
  await assert.rejects(api.listCreated({ signal: controller.signal }), {
    code: "AUTH_REQUIRED",
  });
  assert.equal(expired.mock.callCount(), 1);
});

test("요청 취소와 통신·응답 오류를 구별한다", async () => {
  const abort = new DOMException("Aborted", "AbortError");
  const apiFor = (fetcher) => createProjectApi({ fetcher });

  await assert.rejects(
    apiFor(() => {
      throw abort;
    }).list(),
    (error) => error === abort,
  );
  await assert.rejects(
    apiFor(() => {
      throw new TypeError("Failed to fetch");
    }).list(),
    (error) =>
      error instanceof ProjectApiError && error.code === "NETWORK_ERROR",
  );
  await assert.rejects(apiFor(() => new Response("wrong")).list(), {
    code: "INVALID_RESPONSE",
  });
});

test("계정 불일치가 발생하면 쓰기를 재시도하지 않고 현재 세션을 다시 확인한다", async (t) => {
  let currentSession = session;
  const onSessionChanged = t.mock.fn();
  const fetcher = t.mock.fn(() => new Response(null, { status: 412 }));
  const api = createProjectApi({
    getSession: () => currentSession,
    onSessionChanged,
    fetcher,
  });
  await assert.rejects(api.apply(1, "FE"), { code: "SESSION_CHANGED" });
  assert.equal(fetcher.mock.callCount(), 1);
  assert.deepEqual(onSessionChanged.mock.calls[0].arguments, [session]);

  const staleApi = createProjectApi({
    getSession: () => currentSession,
    onSessionChanged,
    fetcher: () => {
      currentSession = { userId: "8" };
      return new Response(null, { status: 412 });
    },
  });
  await assert.rejects(staleApi.listCreated(), { code: "SESSION_CHANGED" });
  assert.equal(onSessionChanged.mock.callCount(), 1);
});

test("지원 자격 오류를 서버 오류 코드에 맞춰 표시한다", async () => {
  for (const [code, message] of [
    ["OWN_PROJECT", /본인이 작성한/],
    ["INVALID_MAJOR", /직군/],
    ["APPLICATION_CLOSED", /마감/],
  ]) {
    const api = createProjectApi({
      getSession: () => session,
      fetcher: () => Response.json({ code }, { status: 400 }),
    });
    await assert.rejects(api.apply(1, "FE"), { code, message });
  }
});

test("로컬 데이터 ID가 서버 요청에 들어가는 것을 막는다", async (t) => {
  const fetcher = t.mock.fn();
  const api = createProjectApi({ getSession: () => session, fetcher });
  await assert.rejects(api.remove("demo-project"), { code: "INVALID_ID" });
  await assert.rejects(api.decide(1, Number.MAX_SAFE_INTEGER + 1, true), {
    code: "INVALID_ID",
  });
  assert.equal(fetcher.mock.callCount(), 0);
});

test("/user 조회 세 경로에 쿠키 세션을 사용한다", async (t) => {
  let session;
  const { signal } = new AbortController();
  const fetcher = t.mock.fn(() => Response.json([], { status: 201 }));
  const api = createProjectApi({ baseUrl, fetcher, getSession: () => session });
  const routes = [
    [() => api.listCreated({ signal }), "/user/created"],
    [
      () => api.readCreated("9223372036854775807", { signal }),
      "/user/created/9223372036854775807",
    ],
    [() => api.listApplied({ signal }), "/user/apply"],
  ];
  for (const [call] of routes) {
    await assert.rejects(call(), { code: "AUTH_REQUIRED" });
  }
  assert.equal(fetcher.mock.callCount(), 0);

  session = { userId: "7" };
  for (const [call] of routes) assert.deepEqual(await call(), []);
  assert.deepEqual(
    fetcher.mock.calls.map((call) => call.arguments),
    routes.map(([, path]) => [
      baseUrl + path,
      {
        method: "GET",
        headers: { Accept: "application/json", "X-Expected-User-Id": "7" },
        credentials: "include",
        signal,
      },
    ]),
  );
  await assert.rejects(api.readCreated("../invalid"), { code: "INVALID_ID" });
  assert.equal(fetcher.mock.callCount(), routes.length);
});
