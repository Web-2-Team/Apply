const db = require("../config/mysql");
const conn = db.init();
db.connect(conn);

const crypto = require('node:crypto');

async function login(req,res){
    const user = req.body;
    
    try{
        conn.query(
            "SELECT * FROM table_user WHERE email = ?",
            [user.email],
            async function (err, result) {
                if (err) {
                    console.error(err);
                    return res.status(500).send("조회 실패");
                }
                const user_id = result[0].user-id;

                const token = crypto.randomBytes(32).toString('hex');

                const sessionhash = crypto.createHash('sha256').update(token).digest('hex');

                conn.query(
                    `INSERT INTO table_session
                    (session_id, user-id, created_at, expired_at)
                    VALUES (?, ?, NOW(), DATE_ADD(NOW(), INTERVAL 1 HOUR))`, //만료시간 확인뒤, 수정(interval hour)
                    [sessionhash, user_id]
                );        
                res.cookie('session', token, {
                    httpOnly: true,
                    secure: true,
                    sameSite: 'lax',
                    maxAge: 60 * 60 * 1000, //1시간을 기준으로 하고있는 시간. 수정 필요
                    path: '/'
                });
                return res.status(200).json({
                    message: "로그인 성공"
                });
            }
        );
    }
    catch(err){
        console.error(err);
        return res.status(500).send("조회 실패");
    }
    
}

module.exports = login;

