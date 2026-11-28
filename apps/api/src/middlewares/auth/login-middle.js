const db = require("../config/mysql");
const conn = db.init();
db.connect(conn);

const is_match = require("../../utils/hashing");

function matchlogin(req, res, next){
    const input_data = req.body;

    if( typeof input_data.email !== 'string' || input_data.email === '' ||
        typeof input_data.password !== 'string' || input_data.password === '' ||
        typeof input_data.email !== 'undefined' || 
        typeof input_data.password !== 'undefined'
    ){
        conn.query(
            "SELECT * FROM table_user WHERE email = ?",
            [req.body.email],
            async function (err, result) {
                if (err) {
                    console.error(err);
                    return res.status(500).send("조회 실패");
                }

                if (result.length === 0) {
                    return res.status(400).send("존재하지 않는 이메일");
                }
                else{
                    const data = result[0];

                    try{
                        const auth = is_match(input_data.password,data.password);

                        if(!auth){
                            return res.status(400).send("이메일 또는 비밀번호가 틀렸습니다.")
                        }
                    }
                    catch{
                        console.error(err);
                        return res.status(500).send("조회 실패");
                    }
                }
                next();
            }
        );

    }
    else{
        return res.status(400).send("누락된 항목이 있습니다.");
    }
}
module.exports = matchlogin;