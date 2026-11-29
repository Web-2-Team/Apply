const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

function userApply(req, res) {
    const userId = req.authenticatedUserId;

    conn.query(
        `SELECT project.*, application.is_passed, application.major_name
         FROM table_applied_project AS application
         INNER JOIN table_project AS project ON project.project_id = application.project_id
         WHERE application.user_id = ?`,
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

module.exports = { userApply };
