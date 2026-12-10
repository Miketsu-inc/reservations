export class ApiError extends Error {
  constructor(status, error) {
    super(error?.message ?? `Request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.code = error?.code;
    this.meta = error?.meta;
  }
}

async function request(method, path, { body, params } = {}) {
  let url = `/api/v1${path}`;
  if (params) {
    const query = new URLSearchParams(params).toString();
    if (query) url += `?${query}`;
  }

  const response = await fetch(url, {
    method,
    headers: {
      Accept: "application/json",
      ...(body !== undefined && { "Content-Type": "application/json" }),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  // empty bodies (204) and non-json error pages (e.g. a proxy 502) parse to null
  const json = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(response.status, json?.error);
  }

  return json?.data;
}

export const api = {
  get: (path, options) => request("GET", path, options),
  post: (path, body, options) => request("POST", path, { ...options, body }),
  put: (path, body, options) => request("PUT", path, { ...options, body }),
  patch: (path, body, options) => request("PATCH", path, { ...options, body }),
  delete: (path, body, options) =>
    request("DELETE", path, { ...options, body }),
};
