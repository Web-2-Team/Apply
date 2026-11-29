const db = require("../../config/mysql");
const session = require("../../middlewares/auth/session-middle");
const conn = db.init();
db.connect(conn);

async function projectUpdate(req, res) {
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
            if (err || result.length === 0) {
                console.error(err);
                return res.status(500).send("해당 프로젝트의 아이디나 유저의 아이디가 일치하지 않음");
            }
            conn.query("UPDATE table_project SET title = ?, subtitle = ?, description = ?, deadline = ? WHERE project_id = ?",
                [req.body.title, req.body.subtitle, req.body.desc, req.body.deadline, req.params.projectId],
                function (err, result) {
                    if (err) {
                        console.error(err);
                        return res.status(500).send("수정 실패");
                    }
                    const projectId = req.params.projectId;
                    conn.query("DELETE FROM table_major WHERE project_id = ? ",
                        [projectId],
                        function (err, result) {
                            if (err) {
                                console.error(err);
                                return res.status(500).send("수정 실패");
                            }
                        });

                    const majors = Object.entries(req.body.major ?? {});
                    const majorSize = majors.map(() => "(?, ?, ?)").join(", ");
                    const majorValues = majors.flatMap(
                        ([name, size]) => [projectId, name, size])
                    conn.query("INSERT INTO table_major (project_id, major_name, major_size) VALUES " + majorSize,
                        majorValues,
                        function (err, result) {
                            if (err) {
                                console.error(err);
                                return res.status(500).send("수정 실패");
                            }
                            res.send(result);
                        }
                    );
                }
            )
        }
    )
}

module.exports = { projectUpdate };
