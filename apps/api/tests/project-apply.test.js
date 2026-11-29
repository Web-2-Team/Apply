const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const test = require("node:test");
const { runInNewContext } = require("node:vm");

const controllerSource = readFileSync(
    resolve(__dirname, "../src/controllers/project/project-apply.js"),
    "utf8"
);

function setup({
    project = { user_id: 7, is_open: 1 },
    duplicate = false,
    recruitingMajor = { major_name: "Backend" },
    lockAcquired = true,
    insertResult = { affectedRows: 1, insertId: 21 },
    insertError,
    releaseError,
    destroyError,
} = {}) {
    const calls = [];
    const loggedErrors = [];
    const connection = {
        async query(sql, params) {
            if (sql.includes("GET_LOCK")) {
                calls.push("lock");
                return [[{ acquired: lockAcquired ? 1 : 0 }]];
            }
            if (sql.includes("RELEASE_LOCK")) {
                calls.push("release");
                if (releaseError) throw releaseError;
                return [[{ released: 1 }]];
            }
            if (sql.startsWith("SELECT user_id")) {
                calls.push("project");
                assert.match(sql, /deadline > NOW\(\)/);
                assert.match(sql, /FOR UPDATE$/);
                assert.deepEqual(Array.from(params), ["12"]);
                return [project ? [project] : []];
            }
            if (sql.startsWith("SELECT 1")) {
                calls.push("duplicate");
                assert.deepEqual(Array.from(params), ["12", "9"]);
                return [duplicate ? [{ 1: 1 }] : []];
            }
            if (sql.startsWith("SELECT major_name")) {
                calls.push("major");
                assert.match(sql, /major_size > 0/);
                assert.match(sql, /FOR UPDATE$/);
                assert.deepEqual(Array.from(params), ["12", "Backend"]);
                return [recruitingMajor ? [recruitingMajor] : []];
            }
            assert.match(sql, /^INSERT INTO table_applied_project/);
            assert.match(sql, /SELECT project_id, \?, NULL, \? FROM table_project/);
            assert.match(sql, /deadline > NOW\(\)/);
            assert.deepEqual(Array.from(params), ["9", recruitingMajor.major_name, "12"]);
            calls.push("insert");
            if (insertError) throw insertError;
            return [insertResult];
        },
        async beginTransaction() { calls.push("begin"); },
        async rollback() { calls.push("rollback"); },
        async commit() { calls.push("commit"); },
        async end() { calls.push("close"); },
    };

    const module = { exports: {} };
    runInNewContext(controllerSource, {
        module,
        console: { error: (error) => loggedErrors.push(error) },
        require(name) {
            if (name !== "../../config/mysql") return require(name);
            return {
                init() {
                    calls.push("connect");
                    return {
                        promise: () => connection,
                        destroy() {
                            calls.push("destroy");
                            if (destroyError) throw destroyError;
                        },
                    };
                },
            };
        },
    });

    async function apply(overrides = {}) {
        const res = {
            status(code) { this.code = code; return this; },
            send(body) { this.body = body; return this; },
        };
        await module.exports.projectApply(
            {
                authenticatedUserId: "9",
                params: { projectId: "12" },
                query: { major: "Backend" },
                body: { userId: "7" },
                ...overrides,
            },
            res
        );
        return res;
    }

    return { apply, calls, loggedErrors };
}

test("지원 자격이 있으면 검증과 저장을 같은 트랜잭션에서 처리한다", async () => {
    const { apply, calls } = setup({ recruitingMajor: { major_name: "BACKEND" } });
    const res = await apply();

    assert.equal(res.code, 200);
    assert.equal(res.body.insertId, 21);
    assert.deepEqual(calls, ["connect", "lock", "begin", "project", "duplicate", "major", "insert", "commit", "release", "close"]);
});

test("인증 정보나 지원 정보가 올바르지 않으면 DB 조회 전에 거부한다", async () => {
    const { apply, calls } = setup();
    assert.equal((await apply({ authenticatedUserId: undefined })).code, 401);
    assert.equal((await apply({ params: {} })).code, 400);
    assert.equal((await apply({ query: { major: "" } })).code, 400);
    assert.deepEqual(calls, []);
});

test("공고가 없으면 404로 응답하고 지원을 저장하지 않는다", async () => {
    const { apply, calls } = setup({ project: null });
    assert.equal((await apply()).code, 404);
    assert.deepEqual(calls, ["connect", "lock", "begin", "project", "rollback", "release", "close"]);
});

test("본인 공고에는 지원할 수 없다", async () => {
    const { apply, calls } = setup({ project: { user_id: 9, is_open: 1 } });
    const res = await apply();
    assert.equal(res.code, 400);
    assert.equal(res.body.code, "OWN_PROJECT");
    assert.equal(calls.includes("insert"), false);
});

test("이미 지원한 공고는 마감 후에도 중복 지원으로 응답한다", async () => {
    const { apply, calls } = setup({ project: { user_id: 7, is_open: 0 }, duplicate: true });
    assert.equal((await apply()).code, 409);
    assert.equal(calls.includes("insert"), false);
});

test("마감된 공고와 모집하지 않는 직군을 각각 거부한다", async () => {
    const closed = setup({ project: { user_id: 7, is_open: 0 } });
    const missingMajor = setup({ recruitingMajor: null });
    const closedResponse = await closed.apply();
    const missingMajorResponse = await missingMajor.apply();
    assert.equal(closedResponse.code, 400);
    assert.equal(closedResponse.body.code, "APPLICATION_CLOSED");
    assert.equal(missingMajorResponse.code, 400);
    assert.equal(missingMajorResponse.body.code, "INVALID_MAJOR");
    assert.equal(closed.calls.includes("insert"), false);
    assert.equal(missingMajor.calls.includes("insert"), false);
});

test("검증과 저장 사이에 마감되면 저장하지 않고 롤백한다", async () => {
    const { apply, calls } = setup({ insertResult: { affectedRows: 0 } });
    const res = await apply();
    assert.equal(res.code, 400);
    assert.equal(res.body.code, "APPLICATION_CLOSED");
    assert.deepEqual(calls.slice(-4), ["insert", "rollback", "release", "close"]);
});

test("DB가 중복 저장을 알려 주면 409를 반환하고 롤백한다", async () => {
    const insertError = Object.assign(new Error("duplicate"), { code: "ER_DUP_ENTRY" });
    const { apply, calls } = setup({ insertError });
    assert.equal((await apply()).code, 409);
    assert.deepEqual(calls.slice(-4), ["insert", "rollback", "release", "close"]);
});

test("동시 지원 잠금 대기가 길어지면 기존의 503을 반환한다", async () => {
    const { apply, calls } = setup({ lockAcquired: false });
    assert.equal((await apply()).code, 503);
    assert.deepEqual(calls, ["connect", "lock", "close"]);
});

test("저장이 완료된 뒤 연결 정리에 실패해도 성공 응답을 유지한다", async () => {
    const releaseError = new Error("release failed");
    const destroyError = new Error("destroy failed");
    const { apply, calls, loggedErrors } = setup({ releaseError, destroyError });
    assert.equal((await apply()).code, 200);
    assert.deepEqual(calls.slice(-3), ["commit", "release", "destroy"]);
    assert.deepEqual(loggedErrors, [releaseError, destroyError]);
});
