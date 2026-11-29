const crypto = require("node:crypto");
const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

function login(req, res) {
    // 앞선 로그인 미들웨어가 검증한 사용자 ID를 사용한다.
    const userId = req.userId;
    // 브라우저에 전달할 세션 원문 토큰을 만든다.
    const token = crypto.randomBytes(32).toString("hex");
    // DB에는 원문 토큰 대신 해시만 저장한다.
    const sessionHash = crypto.createHash("sha256").update(token).digest("hex");

    // 세션을 한 시간 동안 유효한 상태로 저장한다.
    conn.query(
        "INSERT INTO table_session (session_id, user_id, created_at, expired_at) VALUES (?, ?, NOW(), DATE_ADD(NOW(), INTERVAL 1 HOUR))",
        [sessionHash, userId],
        function (err) {
            if (err) {
                console.error(err);
                return res.status(500).send("로그인 실패");
            }

            // 원문 토큰은 HttpOnly 쿠키로만 전달한다.
            res.cookie("session", token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
                maxAge: 60 * 60 * 1000,
                path: "/"
            });
            // 프론트가 화면 상태를 만들 수 있도록 사용자 ID를 응답한다.
            return res.status(200).json({ message: "로그인 성공", userId });
        }
    );
}

module.exports = { login };

