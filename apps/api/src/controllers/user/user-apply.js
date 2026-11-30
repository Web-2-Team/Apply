const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

function userApply(req, res) {
    // 세션에서 확인된 사용자 ID의 지원 내역만 조회한다.
    const userId = req.authenticatedUserId;

    // 지원 테이블과 공고 테이블을 조인해 화면에 필요한 정보를 만든다.
    conn.query(
        `SELECT project.*, application.is_passed, application.major_name
         FROM table_applied_project AS application
         INNER JOIN table_project AS project ON project.project_id = application.project_id
         WHERE application.user_id = ?`,
        [userId],
        function (err, rows) {
            if (err) {
                console.error(err);
                return res.status(500).send("조회 실패");
            }
            res.json(rows);
        }
    );
}

module.exports = { userApply };
