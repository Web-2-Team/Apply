const db = require("../../config/mysql");
const conn = db.init();
db.connect(conn);

function readProfile(req, res) {
  conn.query(
    "SELECT name, number, email, major FROM table_user WHERE user_id = ?",
    [req.authenticatedUserId],
    (error, rows) => {
      if (error) {
        console.error(error.code);
        return res
          .status(500)
          .json({ message: "프로필을 불러오지 못했습니다." });
      }
      const profile = rows[0];
      if (!profile) return res.sendStatus(404);
      return res.json({
        name: profile.name,
        studentId: profile.number,
        email: profile.email,
        majors: profile.major
          .split(",")
          .map((major) => major.trim())
          .filter(Boolean),
      });
    },
  );
}

function updateProfile(req, res) {
  const { name, studentId, email, majors } = req.body ?? {};
  const validText = (value, size) =>
    typeof value === "string" && value.trim() !== "" && value.length <= size;
  if (
    !validText(name, 100) ||
    !validText(studentId, 30) ||
    !validText(email, 255) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !Array.isArray(majors) ||
    majors.length === 0 ||
    majors.some((major) => !validText(major, 100) || major.includes(","))
  ) {
    return res.status(400).json({ message: "프로필 입력값을 확인해 주세요." });
  }

  const major = [...new Set(majors.map((value) => value.trim()))].join(", ");
  if (major.length > 100) {
    return res
      .status(400)
      .json({ message: "전공은 합계 100자 이내로 선택해 주세요." });
  }

  conn.query(
    "UPDATE table_user SET name = ?, number = ?, email = ?, major = ? WHERE user_id = ?",
    [
      name.trim(),
      studentId.trim(),
      email.trim(),
      major,
      req.authenticatedUserId,
    ],
    (error, result) => {
      if (error?.code === "ER_DUP_ENTRY") return res.sendStatus(409);
      if (error) {
        console.error(error.code);
        return res
          .status(500)
          .json({ message: "프로필을 저장하지 못했습니다." });
      }
      if (!result.affectedRows) return res.sendStatus(404);
      return res.sendStatus(204);
    },
  );
}

module.exports = { readProfile, updateProfile };
