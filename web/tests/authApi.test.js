import assert from "node:assert/strict";
import test from "node:test";
import { createAuthApi } from "../src/data/authApi.js";

const credentials = { email: "student@example.test", password: "test-only" };

test("이메일 인증과 회원가입 요청은 명세의 URL과 본문을 사용한다", async () => {
  const calls = [];
  const api = createAuthApi({
    baseUrl: "https://example.test/api/",
    fetcher(url, options) {
      calls.push([url, options.method, JSON.parse(options.body), options.signal]);
      return new Response(null, { status: 201 });
    },
  });
  const signup = { name: "김지원", number: "001", ...credentials, major: "컴퓨터공학" };
  const { signal } = new AbortController();

  await api.sendCode(credentials.email, { signal });
  await api.verifyCode(credentials.email, "012345", { signal });
  await api.signup(signup, { signal });

  assert.deepEqual(calls, [
    ["https://example.test/api/auth/signin/email", "POST", { email: credentials.email }, signal],
    ["https://example.test/api/auth/signin/email_code", "POST", { email: credentials.email, code: "012345" }, signal],
    ["https://example.test/api/auth/signin", "POST", signup, signal],
  ]);
});

test("로그인 응답의 토큰과 사용자 ID로 세션을 구성한다", async () => {
  const api = createAuthApi({
    baseUrl: "/",
    fetcher(url, options) {
      assert.equal(url, "/auth/login");
      assert.equal(options.method, "POST");
      assert.equal(options.headers["Content-Type"], "application/json");
      assert.deepEqual(JSON.parse(options.body), credentials);
      return Response.json({ accessToken: "example-token", userId: 4 }, { status: 201 });
    },
  });
  assert.deepEqual(await api.login(credentials), { accessToken: "example-token", userId: "4" });
});

test("로그인에 필요한 토큰이나 사용자 ID가 없으면 세션을 만들지 않는다", async () => {
  for (const body of [
    { message: "로그인 성공" },
    { accessToken: "example-token" },
    { userId: 4 },
    { accessToken: "example-token", userId: -1 },
  ]) {
    const api = createAuthApi({ baseUrl: "/", fetcher: () => Response.json(body) });
    await assert.rejects(api.login(credentials), /액세스 토큰과 사용자 ID/);
  }
});

test("인증 요청 상태에 맞는 안내를 반환한다", async () => {
  const apiFor = (status) => createAuthApi({
    baseUrl: "/",
    fetcher: () => new Response(null, { status }),
  });

  await assert.rejects(apiFor(400).login(credentials), /이메일 또는 비밀번호/);
  await assert.rejects(apiFor(400).sendCode(credentials.email), /학교 이메일/);
  await assert.rejects(apiFor(400).verifyCode(credentials.email, "bad"), /일치하지 않아요/);
  await assert.rejects(apiFor(401).signup(credentials), /인증을 다시/);
  await assert.rejects(apiFor(409).signup(credentials), /이미 가입한 이메일/);
  await assert.rejects(apiFor(500).login(credentials), /서버 오류/);
});
