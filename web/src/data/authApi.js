import { projectIdString } from "./projectData.js";

const messagesByPathAndStatus = {
  "/login": {
    400: "이메일 또는 비밀번호를 확인해 주세요.",
    401: "이메일 또는 비밀번호를 확인해 주세요.",
  },
  "/signin": {
    400: "가입 정보를 확인해 주세요.",
    401: "학교 이메일 인증을 다시 진행해 주세요.",
    409: "이미 가입한 이메일이에요.",
  },
  "/signin/email": {
    400: "학교 이메일 주소를 입력해 주세요.",
    401: "이미 가입한 이메일이에요.",
    409: "이미 가입한 이메일이에요.",
  },
  "/signin/email_code": {
    400: "인증 코드가 일치하지 않아요.",
  },
};

const invalidSessionMessage =
  "서버 응답에서 사용자 ID를 확인할 수 없어요.";

async function readUserSession(response, signal) {
  let sessionResult;
  try {
    sessionResult = await response.json();
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(invalidSessionMessage, { cause: error });
  }

  const userId = projectIdString(sessionResult?.userId);
  if (!userId) throw new Error(invalidSessionMessage);
  return { userId };
}

export function createAuthApi({ baseUrl, fetcher = globalThis.fetch }) {
  const apiUrl = baseUrl.trim().replace(/\/+$/, "");

  async function request(path, options) {
    try {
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
    const response = await request(`/auth${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(requestBody),
      signal,
    });

    if (response.ok) return response;

    const status = response.status;
    const errorMessage = messagesByPathAndStatus[path][status];
    if (errorMessage) throw new Error(errorMessage);
    if (status >= 500)
      throw new Error("서버 오류가 발생했어요. 잠시 후 다시 시도해 주세요.");
    throw new Error(`인증 요청을 처리하지 못했어요. (HTTP ${status})`);
  }

  return {
    async login({ email, password }, { signal } = {}) {
      const response = await postJson("/login", { email, password }, signal);
      return readUserSession(response, signal);
    },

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

    async signup({ name, number, email, password, major }, { signal } = {}) {
      await postJson(
        "/signin",
        { name, number, email, password, major },
        signal,
      );
    },

    async sendCode(email, { signal } = {}) {
      await postJson("/signin/email", { email }, signal);
    },

    async verifyCode(email, code, { signal } = {}) {
      await postJson("/signin/email_code", { email, code }, signal);
    },
  };
}
