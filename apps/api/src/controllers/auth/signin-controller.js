const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

const hashing = require("../../utils/hashing");

async function signin(req, res) {
  const new_user = req.body;

  //비밀번호 혜싱
  let hashed;
  try {
    hashed = await hashing(new_user.password);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "회원가입 실패" });
  }

  conn.query(
    "INSERT INTO table_user (name, email, password, major, number) VALUES (?, ?,?,?,?)",
    [new_user.name, new_user.email, hashed, new_user.major, new_user.number],
    function (err, result) {
      if (err) {
        if (err.code === "ER_DUP_ENTRY") {
          return res.status(409).json({ message: "이미 가입한 이메일이에요." });
        }
        console.error(err);
        return res.status(500).json({
          message: "회원가입 실패",
        });
      }

      return res.status(201).json({
        message: "회원가입 성공",
      });
    },
  );
}

module.exports = { signin };
