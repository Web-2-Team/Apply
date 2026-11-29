const session = require("../../middlewares/auth/session-middle");

async function userSession(req, res) {
    // 쿠키의 세션 토큰으로 로그인 사용자를 확인한다.
    let userId;
    try {
        userId = await session.is_session(req.cookies?.session);
    } catch (error) {
        console.error(error);
        return res.status(500).send("세션 조회 실패");
    }
    // 유효한 세션이 없으면 비로그인 응답을 보낸다.
    if (userId === null) {
        return res.status(401).send("로그인이 필요합니다.");
    }
    // 프론트가 화면 상태를 만들 수 있도록 사용자 ID만 반환한다.
    return res.json({ userId });
}

module.exports = { userSession };
