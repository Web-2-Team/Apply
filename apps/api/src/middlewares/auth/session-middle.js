const crypto = require("node:crypto");
const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

function is_session(token) {
    return new Promise((resolve, reject) => {
        if (!token) return resolve(null);

        const hash = crypto.createHash("sha256").update(token).digest("hex");

        conn.query(
            "SELECT user_id FROM table_session WHERE session_id = ? AND expired_at > NOW()",
            [hash],
            (err, rows) => {
                if (err) {
                    return reject(err)
                }
                resolve(rows[0]?.user_id ?? null);
            }
        );
    });
}

module.exports = { is_session };