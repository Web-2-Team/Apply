const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

function projectReadAll(req, res) {
    // 공개 공고 목록을 조회한다.
    conn.query("SELECT * FROM table_project", function (err, result) {
        if (err) {
            console.error(err);
            return res.status(500).send("조회 실패");
        }
        res.send(result);
    });
}

function projectReadDetail(req, res) {
    // 공고 기본 정보와 모집 직군을 두 번 조회해 상세 응답을 만든다.
    conn.query("SELECT * FROM table_project WHERE project_id = ?", [req.params.projectId], function (err, readResult) {
        if (err) {
            console.error(err);
            return res.status(500).send("프로젝트 조회 실패");
        }


        // 공고에 연결된 모집 직군 목록을 조회한다.
        conn.query("SELECT * FROM table_major WHERE project_id = ?", [req.params.projectId], function (err, result) {
            if (err) {
                console.error(err);
                return res.status(500).send("직군 조회 실패");
            }

            // 프론트 변환기가 사용할 공고·직군 묶음으로 응답한다.
            res.json({
                project: readResult,
                major: result
            });
        });
    });
}

module.exports = { projectReadAll, projectReadDetail };
