const { is_session } = require("./session-middle");

async function requireAccount(req, res, next) {
    let userId;
    try {
        userId = await is_session(req.cookies?.session);
    } catch (error) {
        console.error(error);
        return res.status(500).send("세션 조회 실패");
    }
    if (userId === null) {
        return res.status(401).send("로그인이 필요합니다.");
    }

    // 쿠키로 인증한 계정이 요청을 보낸 탭의 계정과 일치할 때만 진행한다.
    const expectedUserId = req.get("X-Expected-User-Id");
    if (!expectedUserId || expectedUserId !== String(userId)) {
        return res.status(412).json({ code: "SESSION_CHANGED", message: "로그인 계정이 변경되었습니다." });
    }
    req.authenticatedUserId = userId;
    return next();
}

module.exports = { requireAccount };
