const db = require("../../config/mysql");
const session = require("../../middlewares/auth/session-middle");
const conn = db.init();
db.connect(conn);

async function projectDelete(req, res) {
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
    conn.query("DELETE FROM table_project WHERE project_id = ? AND user_id = ?",
        [req.params.projectId, userId],
        function (err, result) {
            if (err) {
                console.error(err);
                return res.status(500).send("삭제 실패");
            }
            res.send(result);
        }
    );
}

module.exports = { projectDelete };
