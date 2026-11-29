const db = require("../../config/mysql");
const session = require("../../middlewares/auth/session-middle");
const conn = db.init();
db.connect(conn);

async function projectCreate(req, res) {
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
    conn.query("INSERT INTO table_project (user_id, title, subtitle, description, deadline) VALUES (?, ?, ?, ?, ?)",
        [userId, req.body.title, req.body.subtitle, req.body.desc, req.body.deadline],
        function (err, result) {
            if (err) {
                console.error(err);
                return res.status(500).send("생성 실패");
            }

            const majors = Object.entries(req.body.major ?? {});
            const majorSize = majors.map(() => "(?, ?, ?)").join(", ");
            const majorValues = majors.flatMap(
                ([name, size]) => [result.insertId, name, size])

            conn.query("INSERT INTO table_major (project_id, major_name, major_size) VALUES " + majorSize,
                majorValues,
                function (err, result) {
                    if (err) {
                        console.error(err);
                        return res.status(500).send("직군 생성 실패");
                    }
                    res.send(result);
                }
            );
        }
    );
}

module.exports = { projectCreate };
