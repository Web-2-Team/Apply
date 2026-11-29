const assert = require("node:assert/strict");
const test = require("node:test");
const { isSchoolEmail } = require("../src/utils/email-policy");

test("학교 이메일 도메인만 회원가입 이메일로 허용한다", () => {
    assert.equal(isSchoolEmail("student@dsm.hs.kr"), true);
    assert.equal(isSchoolEmail("STUDENT@DSM.HS.KR"), true);
    assert.equal(isSchoolEmail(" student@dsm.hs.kr "), true);
    assert.equal(isSchoolEmail("student@gmail.com"), false);
    assert.equal(isSchoolEmail("student@sub.dsm.hs.kr"), false);
    assert.equal(isSchoolEmail("dsm.hs.kr"), false);
});
