import { api, ApiError } from "@reservations/lib/api/client";
import { afterEach, describe, expect, it, vi } from "vitest";

function mockFetch(status, body) {
  const text =
    typeof body === "string" ? body : body ? JSON.stringify(body) : null;
  // a new Response per call, since a body can only be read once
  const fetchMock = vi.fn(async () => new Response(text, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("api", () => {
  it("prefixes the path and unwraps data", async () => {
    const fetchMock = mockFetch(200, { data: { id: 1 } });

    await expect(api.get("/services")).resolves.toEqual({ id: 1 });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/v1/services");
    expect(init.method).toBe("GET");
    expect(init.body).toBeUndefined();
    expect(init.headers["Content-Type"]).toBeUndefined();
  });

  it("appends params and skips empty ones", async () => {
    const fetchMock = mockFetch(200, { data: [] });

    await api.get("/reviews", { params: { sort: "newest", limit: 10 } });
    await api.get("/reviews", { params: {} });

    expect(fetchMock.mock.calls[0][0]).toBe(
      "/api/v1/reviews?sort=newest&limit=10"
    );
    expect(fetchMock.mock.calls[1][0]).toBe("/api/v1/reviews");
  });

  it("sends a json body", async () => {
    const fetchMock = mockFetch(201, { data: null });

    await api.post("/service-categories", { name: "hair" });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"name":"hair"}');
    expect(init.headers["Content-Type"]).toBe("application/json");
  });

  it("resolves to undefined for empty responses", async () => {
    mockFetch(204, null);

    await expect(api.delete("/services/1")).resolves.toBeUndefined();
  });

  it("throws an ApiError with the server's code and message", async () => {
    mockFetch(409, {
      error: { code: "service_category_name_not_unique", message: "taken" },
    });

    const error = await api.post("/service-categories", {}).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(409);
    expect(error.code).toBe("service_category_name_not_unique");
    expect(error.message).toBe("taken");
  });

  it("throws an ApiError for non-json error responses", async () => {
    mockFetch(502, "<html>Bad Gateway</html>");

    const error = await api.get("/services").catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
    expect(error.code).toBeUndefined();
    expect(error.message).toBe("Request failed with status 502");
  });
});
