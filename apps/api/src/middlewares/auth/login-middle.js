const bcrypt = require("bcrypt");
const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

function matchlogin(req, res, next) {
    const { email, password } = req.body ?? {};

    if (typeof email !== "string" || email.trim() === "" ||
        typeof password !== "string" || password === "") {
        return res.status(400).send("누락된 항목이 있습니다.");
    }

    conn.query(
        "SELECT user_id, password FROM table_user WHERE email = ?",
        [email],
        async function (err, rows) {
            if (err) {
                console.error(err);
                return res.status(500).send("조회 실패");
            }

            if (rows.length === 0) {
                return res.status(401).send("이메일 또는 비밀번호가 틀렸습니다.");
            }

            try {
                const matched = await bcrypt.compare(password, rows[0].password);
                if (!matched) {
                    return res.status(401).send("이메일 또는 비밀번호가 틀렸습니다.");
                }

                req.userId = rows[0].user_id;
                next();
            } catch (error) {
                console.error(error);
                return res.status(500).send("로그인 실패");
            }
        }
    );
}

module.exports = matchlogin;
