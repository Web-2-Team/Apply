const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

function projectDelete(req, res) {
    const userId = req.authenticatedUserId;
    conn.query("DELETE FROM table_project WHERE project_id = ? AND user_id = ?",
        [req.params.projectId, userId],
        function (err, result) {
            if (err) {
                console.error(err);
                return res.status(500).send("삭제 실패");
            }
            res.send(result);
        }
    );
}

module.exports = { projectDelete };
