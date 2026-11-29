const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

const hashing = require("../../utils/hashing");

async function signin(req, res) {
  // 회원가입 미들웨어를 통과한 요청 본문을 읽는다.
  const new_user = req.body;

  // 비밀번호는 평문으로 저장하지 않고 bcrypt로 해싱한다.
  let hashed;
  try {
    hashed = await hashing(new_user.password);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "회원가입 실패" });
  }

  // 해싱된 비밀번호와 사용자 정보를 DB에 저장한다.
  conn.query(
    "INSERT INTO table_user (name, email, password, major, number) VALUES (?, ?,?,?,?)",
    [new_user.name, new_user.email, hashed, new_user.major, new_user.number],
    function (err, result) {
      if (err) {
        // 동시에 같은 이메일이 들어온 경우도 중복 가입으로 처리한다.
        if (err.code === "ER_DUP_ENTRY") {
          return res.status(409).json({ message: "이미 가입한 이메일이에요." });
        }
        console.error(err);
        return res.status(500).json({
          message: "회원가입 실패",
        });
      }

      // 회원가입이 완료되었음을 응답한다.
      return res.status(201).json({
        message: "회원가입 성공",
      });
    },
  );
}

module.exports = { signin };
