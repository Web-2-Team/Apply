const { createHash } = require("node:crypto");
const db = require("../../config/mysql");
const session = require("../../middlewares/auth/session-middle");

async function projectApply(req, res) {
    let userId;
    try {
        userId = await session.is_session(req.cookies?.session);
    } catch (e) {
        console.error(e);
        return res.status(500).send("세션 조회 실패");
    }
    if (userId === null) {
        return res.status(401).send("로그인이 필요합니다.");
    }

    const projectId = req.params.projectId;
    const conn = db.init();
    const lockName = createHash("sha256")
        .update(JSON.stringify([String(projectId), String(userId)]))
        .digest("hex");

    conn.connect(function (connectError) {
        if (connectError) {
            console.error(connectError);
            return res.status(500).send("지원 여부 확인 실패");
        }

        conn.query("SELECT GET_LOCK(?, 10) AS acquired", [lockName], function (lockError, lockRows) {
            if (lockError) {
                console.error(lockError);
                return conn.end(function () {
                    res.status(500).send("지원 여부 확인 실패");
                });
            }
            if (lockRows[0]?.acquired !== 1) {
                return conn.end(function (endError) {
                    if (endError) {
                        console.error(endError);
                        return res.status(500).send("신청 처리 실패");
                    }
                    res.status(503).send("신청 처리 대기 시간 초과");
                });
            }

            function respond(status, body) {
                conn.query("SELECT RELEASE_LOCK(?) AS released", [lockName], function (releaseError, releaseRows) {
                    if (releaseError || releaseRows[0]?.released !== 1) {
                        console.error(releaseError || new Error("지원 신청 잠금 해제 실패"));
                        return conn.end(function (endError) {
                            if (endError) console.error(endError);
                            res.status(500).send("신청 처리 실패");
                        });
                    }
                    conn.end(function (endError) {
                        if (endError) {
                            console.error(endError);
                            return res.status(500).send("신청 처리 실패");
                        }
                        res.status(status).send(body);
                    });
                });
            }

            conn.query(
                "SELECT 1 FROM table_applied_project WHERE project_id = ? AND user_id = ? LIMIT 1",
                [projectId, userId],
                function (err, rows) {
                    if (err) {
                        console.error(err);
                        return respond(500, "지원 여부 확인 실패");
                    }
                    if (rows.length > 0) {
                        return respond(409, "이미 지원한 공고입니다.");
                    }
                    conn.query(
                        "INSERT INTO table_applied_project (project_id, user_id, is_passed, major_name) VALUES (?, ?, NULL, ?)",
                        [projectId, userId, req.query.major],
                        function (insertError, result) {
                            if (insertError) {
                                if (insertError.code === "ER_DUP_ENTRY") {
                                    return respond(409, "이미 지원한 공고입니다.");
                                }
                                console.error(insertError);
                                return respond(500, "신청 실패");
                            }
                            respond(200, result);
                        }
                    );
                }
            );
        });
    });
}

module.exports = { projectApply };
