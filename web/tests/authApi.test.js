import assert from "node:assert/strict";
import test from "node:test";
import { createAuthApi } from "../src/data/authApi.js";

const credentials = { email: "student@example.test", password: "test-only" };

test("이메일 인증과 회원가입 요청은 명세의 URL과 본문을 사용한다", async () => {
  const calls = [];
  const api = createAuthApi({
    baseUrl: "https://example.test/api/",
    fetcher(url, options) {
      assert.equal(options.credentials, "include");
      calls.push([
        url,
        options.method,
        JSON.parse(options.body),
        options.signal,
      ]);
      return new Response(null, { status: 201 });
    },
  });
  const signup = {
    name: "김지원",
    number: "001",
    ...credentials,
    major: "컴퓨터공학",
  };
  const { signal } = new AbortController();

  await api.sendCode(credentials.email, { signal });
  await api.verifyCode(credentials.email, "012345", { signal });
  await api.signup(signup, { signal });

  assert.deepEqual(calls, [
    [
      "https://example.test/api/auth/signin/email",
      "POST",
      { email: credentials.email },
      signal,
    ],
    [
      "https://example.test/api/auth/signin/email_code",
      "POST",
      { email: credentials.email, code: "012345" },
      signal,
    ],
    ["https://example.test/api/auth/signin", "POST", signup, signal],
  ]);
});

test("로그인은 세션 쿠키를 허용하고 서버 응답의 사용자 ID를 반환한다", async () => {
  const api = createAuthApi({
    baseUrl: "/",
    fetcher(url, options) {
      assert.equal(url, "/auth/login");
      assert.equal(options.method, "POST");
      assert.equal(options.credentials, "include");
      assert.equal(options.headers["Content-Type"], "application/json");
      assert.deepEqual(JSON.parse(options.body), credentials);
      return Response.json({ message: "로그인 성공", userId: 4 });
    },
  });
  assert.deepEqual(await api.login(credentials), {
    userId: "4",
  });
});

test("유효한 사용자 ID가 없으면 세션을 만들지 않는다", async () => {
  for (const body of [{ message: "로그인 성공" }, { userId: -1 }]) {
    const api = createAuthApi({
      baseUrl: "/",
      fetcher: () => Response.json(body),
    });
    await assert.rejects(api.login(credentials), /사용자 ID/);
  }
});

test("세션 조회는 쿠키를 사용하고 서버가 401을 보내면 비로그인 상태를 반환한다", async () => {
  const { signal } = new AbortController();
  let response = Response.json({ userId: "9223372036854775807" });
  const api = createAuthApi({
    baseUrl: "/api/",
    fetcher(url, options) {
      assert.equal(url, "/api/user/session");
      assert.deepEqual(options, {
        method: "GET",
        headers: { Accept: "application/json" },
        credentials: "include",
        signal,
      });
      return response;
    },
  });

  assert.deepEqual(await api.readSession({ signal }), {
    userId: "9223372036854775807",
  });
  response = new Response(null, { status: 401 });
  assert.equal(await api.readSession({ signal }), null);
  response = new Response(null, { status: 500 });
  await assert.rejects(api.readSession({ signal }), /로그인 상태/);
});

test("인증 요청 상태에 맞는 안내를 반환한다", async () => {
  const apiFor = (status) =>
    createAuthApi({
      baseUrl: "/",
      fetcher: () => new Response(null, { status }),
    });

  await assert.rejects(apiFor(400).login(credentials), /이메일 또는 비밀번호/);
  await assert.rejects(apiFor(400).sendCode(credentials.email), /학교 이메일/);
  await assert.rejects(
    apiFor(400).verifyCode(credentials.email, "bad"),
    /일치하지 않아요/,
  );
  await assert.rejects(apiFor(401).signup(credentials), /인증을 다시/);
  await assert.rejects(apiFor(409).signup(credentials), /이미 가입한 이메일/);
  await assert.rejects(apiFor(500).login(credentials), /서버 오류/);
});
