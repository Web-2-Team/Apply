import { projectIdString } from "./projectData.ts";

const loginRequiredMessage = "로그인이 필요합니다. 다시 로그인해 주세요.";

const badRequestMessages = {
  create: "제목, 한 줄 소개, 내용과 모집 정보를 확인해 주세요.",
  update: "본인이 작성한 공고의 수정 내용을 확인해 주세요.",
  remove: "본인이 작성한 공고만 삭제할 수 있습니다.",
  apply: "본인이 작성한 공고에는 지원할 수 없습니다.",
  decide: "본인이 작성한 공고의 지원자만 심사할 수 있습니다.",
};

export class ProjectApiError extends Error {
  constructor(message, { status = null, code, cause } = {}) {
    super(message, { cause });
    this.name = "ProjectApiError";
    this.status = status;
    this.code = code;
  }
}

function createResponseError(status, operation) {
  if (status === 401)
    return new ProjectApiError(loginRequiredMessage, { status, code: "AUTH_REQUIRED" });
  if (status === 409 && operation === "apply") {
    return new ProjectApiError("이미 지원한 공고입니다.", {
      status,
      code: "ALREADY_APPLIED",
    });
  }
  if (status === 400) {
    return new ProjectApiError(
      badRequestMessages[operation] ?? "공고 요청 내용을 확인해 주세요.",
      { status },
    );
  }
  if (status === 404) {
    const missingItem = operation === "decide" ? "공고 또는 지원자" : "공고";
    return new ProjectApiError(`${missingItem}를 찾을 수 없습니다.`, { status });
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
  fetcher = globalThis.fetch,
}) {
  const apiUrl = baseUrl.trim().replace(/\/+$/, "");

  async function request(
    operation,
    method,
    path,
    {
      payload,
      query,
      signal,
      includeUserId = false,
      requiresLogin = method !== "GET",
    } = {},
  ) {
    const session = await getSession();
    const accessToken = session?.accessToken?.trim();
    const sessionUserId = includeUserId ? projectIdString(session?.userId) : null;
    const missingToken = requiresLogin && !accessToken;
    const missingUserId = includeUserId && !sessionUserId;

    // 공개 조회는 익명으로 허용하고, 내 공고와 지원 내역 조회에는 로그인을 요구한다.
    if (missingToken || missingUserId) {
      throw new ProjectApiError(loginRequiredMessage, {
        status: 401,
        code: "AUTH_REQUIRED",
      });
    }

    const headers = { Accept: "application/json" };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    const requestOptions = { method, headers, signal };

    // 등록과 지원에 필요한 사용자 ID는 로그인 세션에서 가져와 요청 본문에 넣는다.
    const requestBody = includeUserId ? { ...payload, userId: sessionUserId } : payload;
    if (requestBody !== undefined) {
      headers["Content-Type"] = "application/json";
      requestOptions.body = JSON.stringify(requestBody);
    }

    const queryString = query ? `?${new URLSearchParams(query)}` : "";
    let response;
    try {
      response = await fetcher(`${apiUrl}${path}${queryString}`, requestOptions);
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

    if (!response.ok) throw createResponseError(response.status, operation);

    // 조회 요청의 성공 응답만 JSON으로 읽고, 저장 요청의 빈 응답도 그대로 성공 처리한다.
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
    list: ({ signal } = {}) => request("list", "GET", "/project/read", { signal }),
    read: async (projectId, { signal } = {}) =>
      request("read", "GET", `/project/read/${validatePathId(projectId)}`, { signal }),
    listCreated: ({ signal } = {}) =>
      request("listCreated", "GET", "/user/created", { signal, requiresLogin: true }),
    readCreated: async (projectId, { signal } = {}) =>
      request("readCreated", "GET", `/user/created/${validatePathId(projectId)}`, {
        signal,
        requiresLogin: true,
      }),
    listApplied: ({ signal } = {}) =>
      request("listApplied", "GET", "/user/apply", { signal, requiresLogin: true }),
    create: (payload) =>
      request("create", "POST", "/project/create", { payload, includeUserId: true }),
    update: async (projectId, payload) =>
      request("update", "PUT", `/project/update/${validatePathId(projectId)}`, { payload }),
    remove: async (projectId) =>
      request("remove", "DELETE", `/project/delete/${validatePathId(projectId)}`),
    apply: async (projectId, roleCode) =>
      request("apply", "POST", `/project/apply/${validatePathId(projectId)}`, {
        query: { spec: roleCode },
        includeUserId: true,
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
