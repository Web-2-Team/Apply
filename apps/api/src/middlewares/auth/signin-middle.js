// 회원가입 중복 조회에 사용할 MySQL 모듈을 불러온다.
const db = require("../../config/mysql");
// 학교 이메일 도메인 검증 함수를 불러온다.
const { isSchoolEmail } = require("../../utils/email-policy");
// 회원가입 요청에서 사용할 DB 연결을 만든다.
const conn = db.init();
// API 시작 시 DB 연결을 연다.
db.connect(conn);

function matchsignin(req, res, next) {
    // 요청 본문이 없으면 빈 객체로 처리한다.
    const inputData = req.body ?? {};
    // 회원가입에 필요한 필드 목록이다.
    const required = ["name", "number", "email", "password", "major"];

    // 필수값이 빠졌으면 DB 조회 전에 요청을 거부한다.
    if (required.some((field) =>
        typeof inputData[field] !== "string" || inputData[field].trim() === "")) {
        return res.status(400).json({
            code: "MISSING_SIGNUP_FIELD",
            message: "누락된 항목이 있습니다.",
        });
    }

    // 이메일 앞뒤 공백을 제거한 뒤 도메인을 검사한다.
    const email = inputData.email.trim();
    if (!isSchoolEmail(email)) {
        // 학교 이메일이 아니면 가입을 진행하지 않는다.
        return res.status(400).json({
            code: "SCHOOL_EMAIL_REQUIRED",
            message: "dsm.hs.kr 학교 이메일만 가입할 수 있습니다.",
        });
    }
    // 다음 컨트롤러가 정리된 이메일을 사용하도록 본문을 갱신한다.
    inputData.email = email;

    // 같은 이메일이 이미 가입되어 있는지 확인한다.
    conn.query(
        "SELECT 1 FROM table_user WHERE email = ? LIMIT 1",
        [inputData.email],
        function (err, rows) {
            if (err) {
                console.error(err);
                return res.status(500).send("조회 실패");
            }

            // 중복 이메일이면 회원가입을 중단한다.
            if (rows.length > 0) {
                return res.status(409).send("이미 존재하는 이메일");
            }
            // 모든 검증을 통과하면 실제 회원가입 컨트롤러로 이동한다.
            next();
        }
    );
}
module.exports = matchsignin;
