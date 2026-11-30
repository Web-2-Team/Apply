import { projectIdString } from "./projectData.js";

// 서버 상태 코드별로 사용자에게 보여 줄 인증 오류를 정의한다.
const messagesByPathAndStatus = {
  "/login": {
    400: "이메일 또는 비밀번호를 확인해 주세요.",
    401: "이메일 또는 비밀번호를 확인해 주세요.",
  },
  "/signin": {
    400: "가입 정보를 확인해 주세요.",
    401: "가입 정보를 다시 확인해 주세요.",
    409: "이미 가입한 이메일이에요.",
  },
};

// 사용자 ID가 없는 성공 응답은 정상 세션으로 인정하지 않는다.
const invalidSessionMessage =
  "서버 응답에서 사용자 ID를 확인할 수 없어요.";

async function readUserSession(response, signal) {
  // 로그인 응답 JSON을 읽는다.
  let sessionResult;
  try {
    sessionResult = await response.json();
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(invalidSessionMessage, { cause: error });
  }

  // 사용자 ID 형식을 검증해 세션 객체를 만든다.
  const userId = projectIdString(sessionResult?.userId);
  if (!userId) throw new Error(invalidSessionMessage);
  return { userId };
}

export function createAuthApi({ baseUrl, fetcher = globalThis.fetch }) {
  // API 주소 끝의 슬래시를 제거해 경로가 중복되지 않게 한다.
  const apiUrl = baseUrl.trim().replace(/\/+$/, "");

  async function request(path, options) {
    try {
      // 모든 인증 요청에 쿠키를 포함한다.
      return await fetcher(`${apiUrl}${path}`, {
        ...options,
        credentials: "include",
      });
    } catch (error) {
      if (options.signal?.aborted) throw error;
      throw new Error("인증 서버에 연결할 수 없어요. 다시 시도해 주세요.", {
        cause: error,
      });
    }
  }

  async function postJson(path, requestBody, signal) {
    // 인증 라우터 앞에 /auth 경로를 붙여 POST 요청을 보낸다.
    const response = await request(`/auth${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(requestBody),
      signal,
    });

    // 2xx 응답은 호출한 기능에서 성공으로 처리한다.
    if (response.ok) return response;

    // 서버가 구체적인 JSON 오류 메시지를 보내면 우선 사용한다.
    const status = response.status;
    if (response.headers.get("content-type")?.includes("application/json")) {
      const body = await response.json().catch(() => null);
      if (typeof body?.message === "string" && body.message.trim()) {
        throw new Error(body.message);
      }
    }
    // JSON 메시지가 없을 때 경로와 상태에 맞는 기본 메시지를 사용한다.
    const errorMessage = messagesByPathAndStatus[path][status];
    if (errorMessage) throw new Error(errorMessage);
    if (status >= 500)
      throw new Error("서버 오류가 발생했어요. 잠시 후 다시 시도해 주세요.");
    throw new Error(`인증 요청을 처리하지 못했어요. (HTTP ${status})`);
  }

  return {
    // 이메일과 비밀번호로 로그인하고 서버 세션을 반환한다.
    async login({ email, password }, { signal } = {}) {
      const response = await postJson("/login", { email, password }, signal);
      return readUserSession(response, signal);
    },

    // 브라우저 쿠키에 연결된 현재 로그인 세션을 조회한다.
    async readSession({ signal } = {}) {
      const response = await request("/user/session", {
        method: "GET",
        headers: { Accept: "application/json" },
        signal,
      });
      if (response.status === 401) return null;
      if (!response.ok) throw new Error("로그인 상태를 확인하지 못했어요.");
      return readUserSession(response, signal);
    },

    // 회원가입 데이터를 서버로 전송한다.
    async signup({ name, number, email, password, major }, { signal } = {}) {
      await postJson(
        "/signin",
        { name, number, email, password, major },
        signal,
      );
    },
  };
}
