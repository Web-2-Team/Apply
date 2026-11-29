const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

const authDirectory = join(__dirname, "../src/middlewares/auth");

function loadGuard(authenticate) {
    const module = { exports: {} };
    runInNewContext(readFileSync(join(authDirectory, "require-account.js"), "utf8"), {
        module,
        require: () => ({ is_session: authenticate }),
        console: { error() {} }
    });
    return module.exports.requireAccount;
}

function runGuard(authenticate, expectedUserId) {
    const requireAccount = loadGuard(authenticate);
    const req = {
        cookies: { session: "test-cookie" },
        get(name) {
            assert.equal(name, "X-Expected-User-Id");
            return expectedUserId;
        }
    };
    const res = {
        statusCode: 200,
        status(code) { this.statusCode = code; return this; },
        json(value) { this.body = value; },
        send() {}
    };
    let proceeded = false;
    return requireAccount(req, res, () => { proceeded = true; }).then(() => ({
        status: res.statusCode,
        proceeded,
        userId: req.authenticatedUserId
    }));
}

test("요청의 예상 ID가 쿠키로 인증한 계정과 일치하면 통과한다", async () => {
    const result = await runGuard(async (cookie) => {
        assert.equal(cookie, "test-cookie");
        return 7;
    }, "7");
    assert.deepEqual(result, { status: 200, proceeded: true, userId: 7 });
});

test("이전 탭의 계정이거나 헤더가 없으면 계정 전환 전에 요청을 중단한다", async () => {
    for (const expectedUserId of ["7", undefined]) {
        const result = await runGuard(async () => 8, expectedUserId);
        assert.deepEqual(result, { status: 412, proceeded: false, userId: undefined });
    }
});

test("예상 ID만 있고 유효한 쿠키 세션이 없으면 인증을 거부한다", async () => {
    const result = await runGuard(async () => null, "7");
    assert.deepEqual(result, { status: 401, proceeded: false, userId: undefined });
});

test("세션 조회 실패는 비로그인이나 계정 변경과 구분한다", async () => {
    const result = await runGuard(async () => { throw new Error("DB offline"); }, "7");
    assert.deepEqual(result, { status: 500, proceeded: false, userId: undefined });
});
