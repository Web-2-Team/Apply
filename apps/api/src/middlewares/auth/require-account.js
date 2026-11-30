const { is_session } = require("./session-middle");

async function requireAccount(req, res, next) {
    // 세션 쿠키에서 인증된 사용자 ID를 조회한다.
    let userId;
    try {
        userId = await is_session(req.cookies?.session);
    } catch (error) {
        console.error(error);
        return res.status(500).send("세션 조회 실패");
    }
    // 세션이 없으면 로그인 필요 응답을 보낸다.
    if (userId === null) {
        return res.status(401).send("로그인이 필요합니다.");
    }

    // 쿠키 계정과 화면이 기대하는 계정이 다르면 오래된 요청을 중단한다.
    const expectedUserId = req.get("X-Expected-User-Id");
    if (!expectedUserId || expectedUserId !== String(userId)) {
        return res.status(412).json({ code: "SESSION_CHANGED", message: "로그인 계정이 변경되었습니다." });
    }
    // 컨트롤러가 신뢰할 수 있는 사용자 ID를 요청 객체에 저장한다.
    req.authenticatedUserId = userId;
    // 인증이 끝났으므로 다음 미들웨어 또는 컨트롤러를 실행한다.
    return next();
}

module.exports = { requireAccount };
