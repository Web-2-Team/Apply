const db = require("../../config/mysql");
const session = require("../../middlewares/auth/session-middle");
const conn = db.init();
db.connect(conn);

async function userCreatedAll(req, res) {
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
    conn.query("SELECT * FROM table_project WHERE user_id = ?", [userId], function (err, result) {
        if (err) {
            console.error(err);
            return res.status(500).send("조회 실패");
        }
        res.send(result);
    });
}

async function userCreatedDetail(req, res) {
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
    conn.query("SELECT * FROM table_project WHERE project_id = ? AND user_id = ?", [req.params.projectId, userId], function (err, readResult) {
        if (err) {
            console.error(err);
            return res.status(500).send("프로젝트 조회 실패");
        }
        if (readResult.length === 0) {
            return res.status(404).send("프로젝트를 찾을 수 없습니다.");
        }
        conn.query("SELECT * FROM table_major WHERE project_id = ?", [req.params.projectId], function (err, result) {
            if (err) {
                console.error(err);
                return res.status(500).send("직군 조회 실패");
            }

            res.json({
                project: readResult,
                major: result
            });
        });
    });
}

module.exports = { userCreatedAll, userCreatedDetail };
