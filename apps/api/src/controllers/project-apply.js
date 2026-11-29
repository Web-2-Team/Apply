const { createHash } = require("node:crypto");
const db = require("../config/mysql");

function isValidId(value) {
    return (typeof value === "number" && Number.isSafeInteger(value) && value > 0) ||
        (typeof value === "string" && /^[1-9]\d*$/.test(value));
}

function query(conn, sql, params) {
    return new Promise((resolve, reject) => {
        conn.query(sql, params, (error, rows) => {
            if (error) return reject(error);
            resolve(rows);
        });
    });
}

function projectApply(req, res) {
    const projectId = req.params?.projectId;
    const userId = req.body?.userId;
    if (!isValidId(projectId) || !isValidId(userId)) {
        return res.status(400).send("잘못된 신청 정보입니다.");
    }

    return applyProject(projectId, userId, req.query?.spec, res);
}

async function applyProject(projectId, userId, spec, res) {
    const lockName = createHash("sha256")
        .update(JSON.stringify([String(projectId), String(userId)]))
        .digest("hex");
    const conn = db.init();
    let connected = false;
    let lockAcquired = false;
    let applicationSaved = false;
    let status = 500;
    let body = "지원 여부 확인 실패";
    let failureMessage = body;

    try {
        await new Promise((resolve, reject) => {
            conn.connect((error) => {
                if (error) return reject(error);
                connected = true;
                resolve();
            });
        });

        const lockRows = await query(conn, "SELECT GET_LOCK(?, 10) AS acquired", [lockName]);
        if (lockRows[0]?.acquired !== 1) {
            status = 503;
            body = "신청 처리 대기 시간 초과";
        } else {
            lockAcquired = true;
            const rows = await query(
                conn,
                "SELECT 1 FROM table_applied_project WHERE `project-id` = ? AND `user-id` = ? LIMIT 1",
                [projectId, userId]
            );
            if (rows.length > 0) {
                status = 409;
                body = "이미 지원한 공고입니다.";
            } else {
                failureMessage = "신청 실패";
                const result = await query(
                    conn,
                    "INSERT INTO table_applied_project (`project-id`, `user-id`, `is-passed`, `spec-name`) VALUES (?, ?, NULL, ?)",
                    [projectId, userId, spec]
                );
                applicationSaved = true;
                status = 200;
                body = result;
            }
        }
    } catch (error) {
        if (error?.code === "ER_DUP_ENTRY") {
            status = 409;
            body = "이미 지원한 공고입니다.";
        } else {
            console.error(error);
            status = 500;
            body = failureMessage;
        }
    } finally {
        if (connected && lockAcquired) {
            try {
                const releaseRows = await query(conn, "SELECT RELEASE_LOCK(?) AS released", [lockName]);
                if (releaseRows[0]?.released !== 1) {
                    throw new Error("지원 신청 잠금 해제 실패");
                }
            } catch (error) {
                console.error(error);
                if (!applicationSaved) {
                    status = 500;
                    body = "신청 처리 실패";
                }
            }
        }

        if (connected) {
            try {
                await new Promise((resolve, reject) => {
                    conn.end((error) => error ? reject(error) : resolve());
                });
            } catch (error) {
                console.error(error);
                if (!applicationSaved) {
                    status = 500;
                    body = "신청 처리 실패";
                }
            }
        } else {
            try {
                conn.destroy();
            } catch (error) {
                console.error(error);
            }
        }
    }

    return res.status(status).send(body);
}

module.exports = { projectApply };
