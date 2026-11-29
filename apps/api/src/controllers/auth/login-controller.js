const crypto = require("node:crypto");
const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

function login(req, res) {
    const userId = req.userId;
    const token = crypto.randomBytes(32).toString("hex");
    const sessionHash = crypto.createHash("sha256").update(token).digest("hex");

    conn.query(
        "INSERT INTO table_session (session_id, user_id, created_at, expired_at) VALUES (?, ?, NOW(), DATE_ADD(NOW(), INTERVAL 1 HOUR))",
        [sessionHash, userId],
        function (err) {
            if (err) {
                console.error(err);
                return res.status(500).send("로그인 실패");
            }

            res.cookie("session", token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
                maxAge: 60 * 60 * 1000,
                path: "/"
            });
            return res.status(200).json({ message: "로그인 성공", userId });
        }
    );
}

module.exports = { login };

