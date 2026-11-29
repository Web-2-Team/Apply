const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

function matchsignin(req, res, next) {
    const inputData = req.body ?? {};
    const required = ["name", "number", "email", "password", "major"];

    if (required.some((field) =>
        typeof inputData[field] !== "string" || inputData[field].trim() === "")) {
        return res.status(400).send("누락된 항목이 있습니다.");
    }

    conn.query(
        "SELECT 1 FROM table_user WHERE email = ? LIMIT 1",
        [inputData.email],
        function (err, rows) {
            if (err) {
                console.error(err);
                return res.status(500).send("조회 실패");
            }

            if (rows.length > 0) {
                return res.status(409).send("이미 존재하는 이메일");
            }
            next();
        }
    );
}
module.exports = matchsignin;
