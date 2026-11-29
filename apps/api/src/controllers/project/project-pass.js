const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

function projectPass(req, res) {
    // 심사 요청을 보낸 공고자의 인증 ID를 사용한다.
    const userId = req.authenticatedUserId;
    // 쿼리 문자열을 boolean 의미로 검증한다.
    const pass = req.query.pass;
    if (pass !== "true" && pass !== "false") {
        return res.status(400).send("합격 여부를 확인해 주세요.");
    }
    // 해당 공고가 현재 사용자의 소유인지 확인한다.
    conn.query("SELECT * FROM table_project WHERE project_id = ? AND user_id = ?",
        [req.params.projectId, userId],
        function (err, result) {
            if (err) {
                console.error(err);
                return res.status(500).send("공고 소유자 조회 실패");
            }
            if (result.length === 0) {
                return res.status(404).send("심사할 공고를 찾을 수 없습니다.");
            }
            // 소유권 확인 후 지원자의 합격 여부를 갱신한다.
            conn.query("UPDATE table_applied_project SET is_passed = ? WHERE project_id = ? AND user_id = ?",
                [pass === "true" ? 1 : 0, req.params.projectId, req.params.userId],
                function (err, result) {
                    if (err) {
                        console.error(err);
                        return res.status(500).send("합격 여부 결정 실패");
                    }
                    if (result.affectedRows === 0) {
                        return res.status(404).send("해당 지원자를 찾을 수 없습니다.");
                    }
                    res.send(result);
                }
            )
        }
    );
}

module.exports = { projectPass };
