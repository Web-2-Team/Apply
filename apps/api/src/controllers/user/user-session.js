const session = require("../../middlewares/auth/session-middle");

async function userSession(req, res) {
    let userId;
    try {
        userId = await session.is_session(req.cookies?.session);
    } catch (error) {
        console.error(error);
        return res.status(500).send("세션 조회 실패");
    }
    if (userId === null) {
        return res.status(401).send("로그인이 필요합니다.");
    }
    return res.json({ userId });
}

module.exports = { userSession };
