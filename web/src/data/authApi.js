import { projectIdString } from "./projectData.ts";

const errors = {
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

const invalidSession =
  "로그인 응답에서 액세스 토큰과 사용자 ID를 확인할 수 없어요.";

export function createAuthApi({ baseUrl, fetcher = globalThis.fetch }) {
  const authUrl = `${baseUrl.trim().replace(/\/+$/, "")}/auth`;

  async function post(path, body, signal) {
    let response;
    try {
      response = await fetcher(`${authUrl}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
        signal,
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new Error("인증 서버에 연결할 수 없어요. 다시 시도해 주세요.");
    }

    if (!response.ok) {
      throw new Error(
        errors[path][response.status] ??
          (response.status >= 500
            ? "서버 오류가 발생했어요. 잠시 후 다시 시도해 주세요."
            : `인증 요청을 처리하지 못했어요. (HTTP ${response.status})`),
      );
    }

    return response;
  }

  return {
    async login({ email, password }, { signal } = {}) {
      const response = await post("/login", { email, password }, signal);
      let data;
      try {
        data = await response.json();
      } catch (error) {
        if (signal?.aborted) throw error;
        throw new Error(invalidSession);
      }

      const headerToken = /^Bearer\s+(.+)$/i.exec(
        response.headers.get("Authorization") ?? "",
      )?.[1];
      const token = data?.accessToken ?? data?.["access-token"] ?? headerToken;
      const userId = projectIdString(data?.userId ?? data?.["user-id"]);
      if (typeof token !== "string" || !token.trim() || !userId) {
        throw new Error(invalidSession);
      }

      return { accessToken: token.trim(), userId };
    },

    async signup({ name, number, email, password, major }, { signal } = {}) {
      await post("/signin", { name, number, email, password, major }, signal);
    },

    async sendCode(email, { signal } = {}) {
      await post("/signin/email", { email }, signal);
    },

    async verifyCode(email, code, { signal } = {}) {
      await post("/signin/email_code", { email, code }, signal);
    },
  };
}
