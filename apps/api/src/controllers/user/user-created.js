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
    // 현재 로그인 사용자가 작성한 공고만 조회한다.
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
    // 공고 상세와 지원자 심사에 필요한 데이터를 조회한다.
    const userId = req.authenticatedUserId;
    const projectId = req.params.projectId;
    conn.query(`${projectWithApplicantCount} WHERE project.project_id = ? AND project.user_id = ?`, [projectId, userId], function (err, projects) {
        if (err) {
            console.error(err);
            return res.status(500).send("프로젝트 조회 실패");
        }
        if (projects.length === 0) {
            return res.status(404).send("프로젝트를 찾을 수 없습니다.");
        }
        conn.query("SELECT * FROM table_major WHERE project_id = ?", [projectId], function (err, majors) {
            if (err) {
                console.error(err);
                return res.status(500).send("직군 조회 실패");
            }

            // 공고 소유자를 확인한 뒤 심사 화면에 필요한 지원자 정보만 읽는다.
            conn.query(
                `SELECT application.apply_project_id, application.user_id, applicant.name,
                        application.major_name, application.is_passed
                 FROM table_applied_project AS application
                 INNER JOIN table_user AS applicant ON applicant.user_id = application.user_id
                 INNER JOIN table_project AS project ON project.project_id = application.project_id
                 WHERE application.project_id = ? AND project.user_id = ?
                 ORDER BY application.apply_project_id DESC`,
                [projectId, userId],
                function (err, applicants) {
                    if (err) {
                        console.error(err);
                        return res.status(500).send("지원자 조회 실패");
                    }
                    res.json({ project: projects, major: majors, applicants });
                }
            );
        });
    });
}

module.exports = { userCreatedAll, userCreatedDetail };
