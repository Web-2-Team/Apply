const db = require("../config/mysql");
const conn = db.init();
db.connect(conn);

function projectApply(req, res) {
    const projectId = req.params.projectId;
    const userId = req.body.userId;
    conn.query(
        "SELECT 1 FROM table_applied_project WHERE `project-id` = ? AND `user-id` = ? LIMIT 1",
        [projectId, userId],
        function (err, rows) {
            if (err) {
                console.error(err);
                return res.status(500).send("지원 여부 확인 실패");
            }
            if (rows.length > 0) {
                return res.status(409).send("이미 지원한 공고입니다.");
            }
            conn.query(
                "INSERT INTO table_applied_project (`project-id`, `user-id`, `is-passed`, `spec-name`) VALUES (?, ?, NULL, ?)",
                [projectId, userId, req.query.spec],
                function (insertError, result) {
                    if (insertError) {
                        console.error(insertError);
                        return res.status(500).send("신청 실패");
                    }
                    res.send(result);
                }
            );
        }
    );
}

module.exports = { projectApply };
