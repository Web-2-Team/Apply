const db = require("../config/mysql");
const conn = db.init();
db.connect(conn);


function is_session(input){
    const input_hash = crypto.createHash('sha256').update(input).digest('hex');

    conn.query(
        `SELECT user-id FROM table_session
        WHERE session_id = ?
        AND expires_at > NOW()`,
        [input_hash],
        function(err, result){
            if(result[0].length === 0){
                return 0;
            }
            return 1;
        }
    );
}