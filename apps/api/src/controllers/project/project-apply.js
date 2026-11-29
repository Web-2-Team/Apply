const { createHash } = require("node:crypto");
const db = require("../../config/mysql");

const duplicateApplication = "이미 지원한 공고입니다.";
const applicationClosed = {
    code: "APPLICATION_CLOSED",
    message: "모집이 마감되어 지원할 수 없어요.",
};

function isValidId(value) {
    return (typeof value === "number" && Number.isSafeInteger(value) && value > 0) ||
        (typeof value === "string" && /^[1-9]\d*$/.test(value));
}

async function projectApply(req, res) {
    const userId = req.authenticatedUserId;
    if (!isValidId(userId)) {
        return res.status(401).send("로그인이 필요합니다.");
    }

    const projectId = req.params?.projectId;
    const major = req.query?.major;
    if (!isValidId(projectId) || typeof major !== "string" || !major.trim()) {
        return res.status(400).send("잘못된 신청 정보입니다.");
    }

    const response = await applyProject(projectId, userId, major);
    return res.status(response.status).send(response.body);
}

async function applyProject(projectId, userId, major) {
    const lockName = createHash("sha256")
        .update(JSON.stringify([String(projectId), String(userId)]))
        .digest("hex");
    let rawConnection;
    let connection;
    let lockAcquired = false;
    let transactionOpen = false;
    let failureMessage = "지원 여부 확인 실패";

    try {
        rawConnection = db.init();
        connection = rawConnection.promise();

        const [lockRows] = await connection.query("SELECT GET_LOCK(?, 10) AS acquired", [lockName]);
        if (lockRows[0]?.acquired !== 1) {
            return { status: 503, body: "신청 처리 대기 시간 초과" };
        }
        lockAcquired = true;

        // 공고 수정 및 삭제와 지원 저장이 겹치지 않도록 같은 공고 행을 잠근다.
        await connection.beginTransaction();
        transactionOpen = true;
        const [[project]] = await connection.query(
            "SELECT user_id, deadline > NOW() AS is_open FROM table_project WHERE project_id = ? FOR UPDATE",
            [projectId]
        );
        if (!project) {
            return { status: 404, body: "공고를 찾을 수 없습니다." };
        }
        if (String(project.user_id) === String(userId)) {
            return {
                status: 400,
                body: { code: "OWN_PROJECT", message: "본인이 작성한 공고에는 지원할 수 없습니다." },
            };
        }

        const [applications] = await connection.query(
            "SELECT 1 FROM table_applied_project WHERE project_id = ? AND user_id = ? LIMIT 1",
            [projectId, userId]
        );
        if (applications.length > 0) {
            return { status: 409, body: duplicateApplication };
        }
        if (Number(project.is_open) !== 1) {
            return { status: 400, body: applicationClosed };
        }

        const [[recruitingMajor]] = await connection.query(
            "SELECT major_name FROM table_major WHERE project_id = ? AND major_name = ? AND major_size > 0 LIMIT 1 FOR UPDATE",
            [projectId, major]
        );
        if (!recruitingMajor) {
            return {
                status: 400,
                body: { code: "INVALID_MAJOR", message: "이 공고에서 모집하는 직군을 선택해 주세요." },
            };
        }

        failureMessage = "신청 실패";
        // 직군을 확인하는 동안 마감 시각이 지날 수 있어 저장하는 쿼리에서도 DB 시각으로 검사한다.
        const [application] = await connection.query(
            "INSERT INTO table_applied_project (project_id, user_id, is_passed, major_name) " +
            "SELECT project_id, ?, NULL, ? FROM table_project WHERE project_id = ? AND deadline > NOW()",
            [userId, recruitingMajor.major_name, projectId]
        );
        if (application.affectedRows === 0) {
            return { status: 400, body: applicationClosed };
        }

        await connection.commit();
        transactionOpen = false;
        return { status: 200, body: application };
    } catch (error) {
        if (error?.code === "ER_DUP_ENTRY") {
            return { status: 409, body: duplicateApplication };
        }
        console.error(error);
        return { status: 500, body: failureMessage };
    } finally {
        // 응답 전에 트랜잭션과 연결을 정리하고 이미 결정한 처리 결과를 유지한다.
        try {
            if (transactionOpen) await connection.rollback();
            if (lockAcquired) {
                const [releaseRows] = await connection.query("SELECT RELEASE_LOCK(?) AS released", [lockName]);
                if (releaseRows[0]?.released !== 1) {
                    throw new Error("지원 신청 잠금 해제 실패");
                }
            }
            await connection?.end();
        } catch (cleanupError) {
            console.error(cleanupError);
            try {
                rawConnection?.destroy();
            } catch (destroyError) {
                console.error(destroyError);
            }
        }
    }
}

module.exports = { projectApply };
