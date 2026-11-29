const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

const controller = readFileSync(
  join(__dirname, "../src/controllers/user/user-created.js"),
  "utf8",
);

function readDetail(results) {
  const queries = [];
  const db = {
    connect() {},
    init: () => ({
      query(sql, params, callback) {
        const result = results[queries.length];
        queries.push({ sql, params: Array.from(params) });
        assert.ok(result, "조회하지 않아야 할 데이터에 접근했다");
        if (result instanceof Error) callback(result);
        else callback(null, result);
      },
    }),
  };
  const module = { exports: {} };
  runInNewContext(controller, {
    module,
    require: () => db,
    console: { error() {} },
  });
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(value) {
      this.body = value;
    },
    json(value) {
      this.body = JSON.parse(JSON.stringify(value));
    },
  };
  module.exports.userCreatedDetail(
    { params: { projectId: "4" }, authenticatedUserId: "7" },
    response,
  );
  return { response, queries };
}

test("공고 소유자에게 심사에 필요한 지원자 정보와 결과만 반환한다", () => {
  const project = [{ project_id: 4, user_id: 7 }];
  const major = [{ project_id: 4, major_name: "FE" }];
  const applicants = [
    {
      apply_project_id: 9,
      user_id: 8,
      name: "지원자",
      major_name: "FE",
      is_passed: null,
    },
  ];
  const { response, queries } = readDetail([project, major, applicants]);
  assert.deepEqual(response.body, { project, major, applicants });
  assert.deepEqual(queries[0].params, ["4", "7"]);
  assert.deepEqual(queries[2].params, ["4", "7"]);
  assert.match(
    queries[2].sql,
    /WHERE application\.project_id = \? AND project\.user_id = \?/,
  );
  assert.match(
    queries[2].sql,
    /SELECT application\.apply_project_id, application\.user_id, applicant\.name,\s+application\.major_name, application\.is_passed/,
  );
});

test("소유한 공고가 아니면 상세 데이터와 지원자를 조회하지 않는다", () => {
  const { response, queries } = readDetail([[]]);
  assert.equal(response.statusCode, 404);
  assert.equal(queries.length, 1);
});

test("빈 지원자 목록과 지원자 조회 실패를 구분한다", () => {
  const project = [{ project_id: 4, user_id: 7 }];
  const empty = readDetail([project, [], []]);
  assert.equal(empty.response.statusCode, 200);
  assert.deepEqual(empty.response.body.applicants, []);

  const failed = readDetail([project, [], new Error("read failed")]);
  assert.equal(failed.response.statusCode, 500);
  assert.equal(failed.response.body, "지원자 조회 실패");
});
