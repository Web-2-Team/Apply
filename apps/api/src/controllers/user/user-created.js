const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

// 지원자가 없는 공고도 목록과 상세에 포함하고 지원자 수를 0으로 반환한다.
const projectWithApplicantCount = `SELECT project.*, COALESCE(applicants.total, 0) AS applicant
    FROM table_project AS project
    LEFT JOIN (
        SELECT project_id, COUNT(*) AS total
        FROM table_applied_project
        GROUP BY project_id
    ) AS applicants ON applicants.project_id = project.project_id`;

function userCreatedAll(req, res) {
    const userId = req.authenticatedUserId;
    conn.query(
        `${projectWithApplicantCount} WHERE project.user_id = ?`,
        [userId],
        function (err, rows) {
            if (err) {
                console.error(err);
                return res.status(500).send("조회 실패");
            }
            res.json(rows);
        }
    );
}

function userCreatedDetail(req, res) {
    const userId = req.authenticatedUserId;
    conn.query(`${projectWithApplicantCount} WHERE project.project_id = ? AND project.user_id = ?`, [req.params.projectId, userId], function (err, readResult) {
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
