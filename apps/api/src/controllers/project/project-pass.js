const db = require("../../config/mysql");
const session = require("../../middlewares/auth/session-middle");
const conn = db.init();
db.connect(conn);

async function projectPass(req, res) {
    let userId;
    try {
        userId = await session.is_session(req.cookies?.session);
    } catch (e) {
        console.error(e);
        return res.status(500).send("세션 조회 실패");
    }
    if (userId === null) {
        return res.status(401).send("로그인이 필요합니다.")
    }
    conn.query("SELECT * FROM table_project WHERE project_id = ? AND user_id = ?",
        [req.params.projectId, userId],
        function (err, result) {
            if (err) {
                console.error(err);
                return res.status(500).send("해당 프로젝트의 아이디나 유저의 아이디가 일치하지 않음");
            }
            conn.query("UPDATE table_applied_project SET is_passed = ? WHERE project_id = ? AND user_id = ?",
                [req.query.pass, req.params.projectId, req.params.userId],
                function (err, result) {
                    if (err) {
                        console.error(err);
                        return res.status(500).send("합격 여부 결정 실패");
                    }
                    res.send(result);
                }
            )
        }
    );
}

module.exports = { projectPass };
