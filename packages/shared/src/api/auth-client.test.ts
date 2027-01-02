import { describe, expect, it, vi } from "vitest";
import { createAuthClient, withAccessToken } from "./auth-client.ts";
import type { TokenSource } from "./auth-client.ts";
import type { ApiClient, RequestOptions } from "./client.ts";
import { ApiError, isApiError } from "./errors.ts";

// The refresh interceptor against a fake client. The storefront's suite
// (apps/web, auth-client.test.ts) runs it with its real session manager,
// and the app's (apps/mobile, session-manager.test.ts) with its own.
const unauthorized = () =>
  new ApiError({ status: 401, code: "UNAUTHORIZED", message: "x" });

/** A client that refuses the tokens in `refused` and records every bearer. */
const fakeClient = (refused: string[] = []) => {
  const bearers: (string | null)[] = [];
  const request = vi.fn((_path: string, options?: RequestOptions) => {
    const bearer = new Headers(options?.headers).get("Authorization");
    bearers.push(bearer);
    return bearer !== null && refused.includes(bearer)
      ? Promise.reject(unauthorized())
      : Promise.resolve("ok");
  });
  return { api: { request } as unknown as ApiClient, bearers };
};

const source = (
  fresh: string | null,
  after: string | null = null,
): TokenSource => ({
  ensureFreshToken: () => Promise.resolve(fresh),
  refreshAfterUnauthorized: vi.fn(() => Promise.resolve(after)),
});

describe("withAccessToken", () => {
  it("reads the token per request and sends a guest's without one", async () => {
    const { api, bearers } = fakeClient();
    let token: string | null = null;
    const client = withAccessToken(api, () => token);

    await client.request("/a");
    token = "t1";
    await client.request("/a");

    expect(bearers).toEqual([null, "Bearer t1"]);
  });
});

describe("createAuthClient", () => {
  it("sends the fresh token", async () => {
    const { api, bearers } = fakeClient();
    await createAuthClient(api, source("t1")).request("/a");
    expect(bearers).toEqual(["Bearer t1"]);
  });

  it("sends a guest's request as it is", async () => {
    const { api, bearers } = fakeClient();
    await createAuthClient(api, source(null)).request("/a");
    expect(bearers).toEqual([null]);
  });

  it("refreshes once after a 401 and sends the request again", async () => {
    const { api, bearers } = fakeClient(["Bearer t1"]);
    await createAuthClient(api, source("t1", "t2")).request("/a");
    expect(bearers).toEqual(["Bearer t1", "Bearer t2"]);
  });

  it("throws the 401 when there is no session to refresh, and never loops", async () => {
    const over = fakeClient(["Bearer t1"]);
    await expect(
      createAuthClient(over.api, source("t1", null)).request("/a"),
    ).rejects.toSatisfy((error) => isApiError(error, "UNAUTHORIZED"));
    expect(over.bearers).toHaveLength(1);

    const still = fakeClient(["Bearer t1", "Bearer t2"]);
    await expect(
      createAuthClient(still.api, source("t1", "t2")).request("/a"),
    ).rejects.toSatisfy((error) => isApiError(error, "UNAUTHORIZED"));
    expect(still.bearers).toHaveLength(2);
  });
});
