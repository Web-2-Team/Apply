const db = require("../../config/mysql");
const session = require("../../middlewares/auth/session-middle");
const conn = db.init();
db.connect(conn);

async function userApply(req, res) {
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
    conn.query("SELECT project_id FROM table_applied_project WHERE user_id = ?", [userId],
        function (err, result) {
        if (err) {
            console.error(err);
            return res.status(500).send("조회 실패");
        }
        const projectIds = result.map(row => row.project_id);
        const placeholder = projectIds.map(() => "?").join(", ");
        if (projectIds.length === 0) {
            return res.json([]);
        }
        conn.query("SELECT * FROM table_project WHERE project_id IN (" + placeholder + ")", projectIds,
            function (err, result) {
            if (err) {
                console.error(err);
                return res.status(500).send("조회 실패");
            }
            res.send(result);
        });
    });
}

module.exports = { userApply };
