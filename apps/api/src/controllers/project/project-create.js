const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

function projectCreate(req, res) {
    const userId = req.authenticatedUserId;

    const major = req.body?.major;
    if (!major || typeof major !== "object" || Array.isArray(major)) {
        return res.status(400).send("major에 모집 직군을 입력해 주세요.");
    }
    const majors = Object.entries(major);
    if (majors.length === 0 || majors.some(([name, size]) =>
        name.trim() === "" || !Number.isInteger(size) || size < 1)) {
        return res.status(400).send("major에는 직군별 모집 인원을 1 이상으로 입력해 주세요.");
    }

    conn.query("INSERT INTO table_project (user_id, title, subtitle, `desc`, deadline) VALUES (?, ?, ?, ?, ?)",
        [userId, req.body.title, req.body.subtitle, req.body.desc, req.body.deadline],
        function (err, result) {
            if (err) {
                console.error(err);
                return res.status(500).send("생성 실패");
            }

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
