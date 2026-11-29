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
    // 인증 미들웨어가 확인한 사용자 ID를 사용한다.
    const userId = req.authenticatedUserId;
    if (!isValidId(userId)) {
        return res.status(401).send("로그인이 필요합니다.");
    }

    // URL 경로에서 공고 ID와 쿼리에서 지원 직군을 읽는다.
    const projectId = req.params?.projectId;
    const major = req.query?.major;
    if (!isValidId(projectId) || typeof major !== "string" || !major.trim()) {
        return res.status(400).send("잘못된 신청 정보입니다.");
    }

    // 실제 검증과 저장은 트랜잭션 함수에서 처리한다.
    const response = await applyProject(projectId, userId, major);
    return res.status(response.status).send(response.body);
}

async function applyProject(projectId, userId, major) {
    // 같은 사용자와 공고 조합이 동시에 처리되지 않도록 잠금 이름을 만든다.
    const lockName = createHash("sha256")
        .update(JSON.stringify([String(projectId), String(userId)]))
        .digest("hex");
    let rawConnection;
    let connection;
    let lockAcquired = false;
    let transactionOpen = false;
    let failureMessage = "지원 여부 확인 실패";

    try {
        // 지원 요청마다 트랜잭션용 연결을 새로 만든다.
        rawConnection = db.init();
        connection = rawConnection.promise();

        // 같은 공고에 대한 동시 지원 처리를 순서대로 실행한다.
        const [lockRows] = await connection.query("SELECT GET_LOCK(?, 10) AS acquired", [lockName]);
        if (lockRows[0]?.acquired !== 1) {
            return { status: 503, body: "신청 처리 대기 시간 초과" };
        }
        lockAcquired = true;

        // 공고 수정 및 삭제와 지원 저장이 겹치지 않도록 같은 공고 행을 잠근다.
        // 공고 조회부터 지원 저장까지 하나의 작업으로 묶는다.
        await connection.beginTransaction();
        transactionOpen = true;
        // 공고 행을 잠근 상태로 읽어 수정·삭제와 충돌하지 않게 한다.
        const [[project]] = await connection.query(
            "SELECT user_id, deadline > NOW() AS is_open FROM table_project WHERE project_id = ? FOR UPDATE",
            [projectId]
        );
        // 존재하지 않는 공고는 지원할 수 없다.
        if (!project) {
            return { status: 404, body: "공고를 찾을 수 없습니다." };
        }
        // 공고 작성자 본인은 자신의 공고에 지원할 수 없다.
        if (String(project.user_id) === String(userId)) {
            return {
                status: 400,
                body: { code: "OWN_PROJECT", message: "본인이 작성한 공고에는 지원할 수 없습니다." },
            };
        }

        // 동일 사용자의 기존 지원 여부를 확인한다.
        const [applications] = await connection.query(
            "SELECT 1 FROM table_applied_project WHERE project_id = ? AND user_id = ? LIMIT 1",
            [projectId, userId]
        );
        if (applications.length > 0) {
            return { status: 409, body: duplicateApplication };
        }
        // 마감된 공고는 지원을 거부한다.
        if (Number(project.is_open) !== 1) {
            return { status: 400, body: applicationClosed };
        }

        // 선택한 직군이 실제로 모집 중인지 확인한다.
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
        // 마감 시각을 INSERT 시점에도 다시 검사하면서 지원을 저장한다.
        const [application] = await connection.query(
            "INSERT INTO table_applied_project (project_id, user_id, is_passed, major_name) " +
            "SELECT project_id, ?, NULL, ? FROM table_project WHERE project_id = ? AND deadline > NOW()",
            [userId, recruitingMajor.major_name, projectId]
        );
        if (application.affectedRows === 0) {
            return { status: 400, body: applicationClosed };
        }

        // 모든 검증과 저장이 성공했으므로 트랜잭션을 확정한다.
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
            // 중간에 실패한 경우 저장 내용을 되돌린다.
            if (transactionOpen) await connection.rollback();
            // 성공·실패와 관계없이 획득한 잠금을 해제한다.
            if (lockAcquired) {
                const [releaseRows] = await connection.query("SELECT RELEASE_LOCK(?) AS released", [lockName]);
                if (releaseRows[0]?.released !== 1) {
                    throw new Error("지원 신청 잠금 해제 실패");
                }
            }
            // 사용한 DB 연결을 닫는다.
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
