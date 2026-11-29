const db = require("../../config/mysql");
const conn = db.init();
const session = require("../../middlewares/auth/session-middle");
db.connect(conn);

async function projectApply(req, res) {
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
    conn.query("INSERT INTO table_applied_project (project_id, user_id, is_passed, major_name) VALUES (?, ?, NULL, ?)",
        [req.params.projectId, userId, req.query.major],
        function (err, result) {
            if (err) {
                console.error(err);
                return res.status(500).send("신청 실패");
            }
            res.send(result);
        }
    );
}

module.exports = { projectApply };
