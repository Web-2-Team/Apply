import { projectIdString } from "./projectData.js";

// 인증이 필요한 요청에서 세션이 없을 때 사용할 공통 메시지이다.
const loginRequiredMessage = "로그인이 필요합니다. 다시 로그인해 주세요.";

// 각 기능의 400 오류를 화면에 맞는 메시지로 변환한다.
const badRequestMessages = {
  updateProfile: "프로필 입력값을 확인해 주세요.",
  create: "제목, 한 줄 소개, 내용과 모집 정보를 확인해 주세요.",
  update: "본인이 작성한 공고의 수정 내용을 확인해 주세요.",
  remove: "본인이 작성한 공고만 삭제할 수 있습니다.",
  apply: "본인이 작성한 공고에는 지원할 수 없습니다.",
  decide: "본인이 작성한 공고의 지원자만 심사할 수 있습니다.",
};

// 지원 API가 내려주는 업무 오류 코드를 사용자 메시지로 변환한다.
const applicationErrorMessages = {
  OWN_PROJECT: "본인이 작성한 공고에는 지원할 수 없습니다.",
  INVALID_MAJOR: "현재 모집 중인 직군을 다시 선택해 주세요.",
  APPLICATION_CLOSED: "모집이 마감되어 지원할 수 없어요.",
};

export class ProjectApiError extends Error {
  constructor(message, { status = null, code, cause } = {}) {
    // 기본 Error에 HTTP 상태와 업무 코드를 추가한다.
    super(message, { cause });
    this.name = "ProjectApiError";
    this.status = status;
    this.code = code;
  }
}

function createResponseError(status, operation) {
  // 서버 상태 코드를 기능별 ProjectApiError로 바꾼다.
  if (operation === "updateProfile" && status === 409) {
    return new ProjectApiError("이미 사용 중인 이메일이에요.", { status });
  }
  if (status === 401)
    return new ProjectApiError(loginRequiredMessage, {
      status,
      code: "AUTH_REQUIRED",
    });
  if (status === 409 && operation === "apply") {
    return new ProjectApiError("이미 지원한 공고입니다.", {
      status,
      code: "ALREADY_APPLIED",
    });
  }
  if (status === 412) {
    return new ProjectApiError(
      "로그인 계정이 변경되었어요. 계정을 확인한 뒤 다시 시도해 주세요.",
      {
        status,
        code: "SESSION_CHANGED",
      },
    );
  }
  if (status === 400) {
    return new ProjectApiError(
      badRequestMessages[operation] ?? "공고 요청 내용을 확인해 주세요.",
      { status },
    );
  }
  if (status === 404) {
    const missingItem =
      operation === "decide"
        ? "공고 또는 지원자"
        : operation === "readProfile" || operation === "updateProfile"
          ? "프로필"
          : "공고";
    return new ProjectApiError(`${missingItem}를 찾을 수 없습니다.`, {
      status,
    });
  }
  if (status >= 500) {
    return new ProjectApiError(
      "서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
      { status },
    );
  }
  return new ProjectApiError(`공고 요청에 실패했습니다. (HTTP ${status})`, {
    status,
  });
}

function validatePathId(rawId) {
  // URL에 넣을 ID는 양의 정수만 허용한다.
  const pathId = String(rawId);
  if (
    (typeof rawId === "number" && !Number.isSafeInteger(rawId)) ||
    !/^[1-9]\d*$/.test(pathId)
  ) {
    throw new ProjectApiError("공고 또는 사용자 번호를 확인해 주세요.", {
      code: "INVALID_ID",
    });
  }
  return pathId;
}

export function createProjectApi({
  baseUrl = "",
  getSession = () => null,
  onUnauthorized,
  onSessionChanged,
  fetcher = globalThis.fetch,
}) {
  // API 주소 끝의 슬래시를 제거해 경로를 일정하게 만든다.
  const apiUrl = baseUrl.trim().replace(/\/+$/, "");

  async function request(
    operation,
    method,
    path,
    { payload, query, signal, requiresLogin = method !== "GET" } = {},
  ) {
    // GET 공개 조회 외의 요청은 기본적으로 로그인을 요구한다.
    const session = requiresLogin ? await getSession() : null;
    // 세션 사용자 ID는 서버가 요청 계정을 확인할 때 사용할 값이다.
    const expectedUserId = projectIdString(session?.userId);
    if (requiresLogin && !expectedUserId) {
      throw new ProjectApiError(loginRequiredMessage, {
        status: 401,
        code: "AUTH_REQUIRED",
      });
    }

    // 모든 응답을 JSON으로 받도록 요청 헤더를 설정한다.
    const headers = { Accept: "application/json" };
    if (requiresLogin) headers["X-Expected-User-Id"] = expectedUserId;
    // 서버는 쿠키의 실제 세션과 헤더의 사용자 ID를 함께 확인한다.
    const requestOptions = { method, headers, signal, credentials: "include" };
    if (payload !== undefined) {
      headers["Content-Type"] = "application/json";
      requestOptions.body = JSON.stringify(payload);
    }

    // query 객체를 URL 쿼리 문자열로 변환한다.
    const queryString = query ? `?${new URLSearchParams(query)}` : "";
    let response;
    try {
      // 실제 HTTP 요청을 실행한다.
      response = await fetcher(
        `${apiUrl}${path}${queryString}`,
        requestOptions,
      );
    } catch (cause) {
      if (signal?.aborted || cause?.name === "AbortError") throw cause;
      throw new ProjectApiError(
        "공고 서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.",
        {
          code: "NETWORK_ERROR",
          cause,
        },
      );
    }

    // 4xx/5xx 응답은 세션 변경 알림과 사용자 오류로 변환한다.
    if (!response.ok) {
      const notifySession =
        response.status === 401
          ? onUnauthorized
          : response.status === 412
            ? onSessionChanged
            : undefined;
      if (requiresLogin && notifySession && !signal?.aborted) {
        // 이전 세션으로 보낸 요청이 새로 로그인한 사용자의 상태를 지우지 않도록 한다.
        if ((await getSession()) === session && !signal?.aborted) {
          notifySession(session);
        }
      }
      if (
        response.status === 400 &&
        operation === "apply" &&
        response.headers.get("content-type")?.includes("application/json")
      ) {
        const errorBody = await response.json().catch(() => null);
        const code = typeof errorBody?.code === "string" ? errorBody.code : "";
        if (Object.hasOwn(applicationErrorMessages, code)) {
          throw new ProjectApiError(applicationErrorMessages[code], {
            status: 400,
            code,
          });
        }
      }
      throw createResponseError(response.status, operation);
    }

    // 조회 요청은 JSON을 읽고 저장 요청의 빈 응답은 성공으로 끝낸다.
    if (method !== "GET") return;

    try {
      return await response.json();
    } catch (cause) {
      if (signal?.aborted || cause?.name === "AbortError") throw cause;
      throw new ProjectApiError("서버의 공고 응답을 읽을 수 없습니다.", {
        status: response.status,
        code: "INVALID_RESPONSE",
        cause,
      });
    }
  }

  return {
    readProfile: ({ signal } = {}) =>
      request("readProfile", "GET", "/user/profile", {
        signal,
        requiresLogin: true,
      }),
    updateProfile: (payload) =>
      request("updateProfile", "PATCH", "/user/profile", { payload }),
    list: ({ signal } = {}) =>
      request("list", "GET", "/project/read", { signal }),
    read: async (projectId, { signal } = {}) =>
      request("read", "GET", `/project/read/${validatePathId(projectId)}`, {
        signal,
      }),
    listCreated: ({ signal } = {}) =>
      request("listCreated", "GET", "/user/created", {
        signal,
        requiresLogin: true,
      }),
    readCreated: async (projectId, { signal } = {}) =>
      request(
        "readCreated",
        "GET",
        `/user/created/${validatePathId(projectId)}`,
        {
          signal,
          requiresLogin: true,
        },
      ),
    listApplied: ({ signal } = {}) =>
      request("listApplied", "GET", "/user/apply", {
        signal,
        requiresLogin: true,
      }),
    create: ({ title, subtitle, desc, major, deadline }) =>
      request("create", "POST", "/project/create", {
        payload: { title, subtitle, desc, major, deadline },
      }),
    update: async (projectId, payload) =>
      request("update", "PUT", `/project/update/${validatePathId(projectId)}`, {
        payload,
      }),
    remove: async (projectId) =>
      request(
        "remove",
        "DELETE",
        `/project/delete/${validatePathId(projectId)}`,
      ),
    apply: async (projectId, roleCode) =>
      request("apply", "POST", `/project/apply/${validatePathId(projectId)}`, {
        query: { major: roleCode },
      }),
    decide: async (projectId, applicantId, isAccepted) =>
      request(
        "decide",
        "PATCH",
        `/project/pass/${validatePathId(projectId)}/${validatePathId(applicantId)}`,
        {
          query: { pass: isAccepted },
        },
      ),
  };
}
