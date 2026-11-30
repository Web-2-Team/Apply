const db = require("../../config/mysql");

async function projectUpdate(req, res) {
    const userId = req.authenticatedUserId;
    if (userId == null) {
        return res.status(401).send("로그인이 필요합니다.");
    }

    const { title, subtitle, desc, deadline, major } = req.body ?? {};
    if (deadline !== undefined && (typeof deadline !== "string" || !deadline.trim())) {
        return res.status(400).send("지원 마감 날짜와 시간을 확인해 주세요.");
    }
    if (!major || typeof major !== "object" || Array.isArray(major)) {
        return res.status(400).send("major에 모집 직군을 입력해 주세요.");
    }
    const majorEntries = Object.entries(major);
    if (majorEntries.length === 0 || majorEntries.some(([name, size]) =>
        !name.trim() || !Number.isInteger(size) || size < 1)) {
        return res.status(400).send("major에는 직군별 모집 인원을 1 이상으로 입력해 주세요.");
    }

    const projectId = req.params.projectId;
    let connection;
    try {
        connection = db.init().promise();
        // 공고와 모집 직군을 함께 수정해 직군 저장에 실패해도 기존 공고를 보존한다.
        await connection.beginTransaction();
        const [ownedProjects] = await connection.query(
            "SELECT project_id FROM table_project WHERE project_id = ? AND user_id = ? FOR UPDATE",
            [projectId, userId]
        );
        if (ownedProjects.length === 0) {
            await connection.rollback();
            return res.status(404).send("수정할 공고를 찾을 수 없습니다.");
        }

        // 마감 값이 생략되면 기존 시각을 다시 쓰지 않는다.
        const deadlineUpdate = deadline === undefined ? "" : ", deadline = ?";
        const projectValues = [title, subtitle, desc];
        if (deadline !== undefined) projectValues.push(deadline);
        await connection.query(
            "UPDATE table_project SET title = ?, subtitle = ?, \`desc\` = ?" + deadlineUpdate + " WHERE project_id = ?",
            [...projectValues, projectId]
        );
        await connection.query("DELETE FROM table_major WHERE project_id = ?", [projectId]);

        const placeholders = majorEntries.map(() => "(?, ?, ?)").join(", ");
        const [result] = await connection.query(
            "INSERT INTO table_major (project_id, major_name, major_size) VALUES " + placeholders,
            majorEntries.flatMap(([name, size]) => [projectId, name, size])
        );
        await connection.commit();
        return res.send(result);
    } catch (error) {
        console.error(error);
        try {
            await connection?.rollback();
        } catch (rollbackError) {
            console.error(rollbackError);
        }
        return res.status(500).send("수정 실패");
    } finally {
        try {
            await connection?.end();
        } catch (closeError) {
            console.error(closeError);
        }
    }
}

module.exports = { projectUpdate };
