import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { createAuthClient } from "@goshop/shared";

import { api } from "@/lib/api";
import {
  apiError,
  deferred,
  fakeApi,
  json,
  networkDown,
  noContent,
} from "@/test/fake-api";
import type { FakeRequest } from "@/test/fake-api";
import { buyer, tokenPair } from "@/test/session";
import {
  createSessionManager,
  refreshMarginMs,
  type SessionManagerOptions,
  type SessionState,
} from "./session-manager";

const REFRESH = "/v1/auth/refresh";
const LOGIN = "/v1/auth/login";
const credentials = { email: buyer.email, password: "rahasia123" };

const body = (request: FakeRequest | undefined) =>
  JSON.parse(request?.init.body as string) as unknown;
const bearer = (request: FakeRequest | undefined) =>
  new Headers(request?.init.headers).get("Authorization");

/** A manager with an in-memory token store and a clock the test moves. */
const setup = (
  stored: string | null = null,
  overrides: Partial<SessionManagerOptions> = {},
) => {
  const disk = { token: stored };
  const log: string[] = [];
  let time = 1_000_000;
  const states: SessionState[] = [];
  const onEnd = jest.fn();
  const manager = createSessionManager({
    api,
    tokens: {
      read: () => Promise.resolve(disk.token),
      write: (token) => {
        log.push(`write ${token}`);
        disk.token = token;
        return Promise.resolve();
      },
      clear: () => {
        log.push("clear");
        disk.token = null;
        return Promise.resolve();
      },
    },
    onChange: (state) => {
      log.push(state.status);
      states.push(state);
    },
    onEnd,
    now: () => time,
    ...overrides,
  });
  return {
    manager,
    disk,
    log,
    states,
    onEnd,
    advance: (ms: number) => {
      time += ms;
    },
  };
};

const answerLogin = (pair = tokenPair(1)) => {
  fakeApi.once("POST", LOGIN, () => json({ data: pair }));
};

beforeEach(() => {
  fakeApi.on("GET", "/v1/me", (request) =>
    bearer(request) === "Bearer revoked"
      ? apiError(401, "UNAUTHORIZED")
      : json({ data: buyer }),
  );
});

describe("refreshMarginMs", () => {
  it("is 30 seconds, or half of a shorter lifetime", () => {
    expect(refreshMarginMs(900_000)).toBe(30_000);
    expect(refreshMarginMs(40_000)).toBe(20_000);
  });
});

describe("login", () => {
  it("stores the refresh token before anybody hears of the session", async () => {
    answerLogin();
    const { manager, disk, log } = setup();

    await manager.login(credentials);

    expect(log).toEqual(["write refresh-1", "authenticated"]);
    expect(disk.token).toBe("refresh-1");
    expect(manager.getAccessToken()).toBe("access-1");
    expect(manager.getUser()).toEqual(buyer);
  });

  it("runs onStart with the new token before publishing", async () => {
    answerLogin();
    const seen: string[] = [];
    const { manager, states } = setup(null, {
      onStart: async (client, user) => {
        seen.push(user.id, String(states.length));
        await client.request("/v1/me");
      },
    });

    await manager.login(credentials);

    expect(seen).toEqual([buyer.id, "0"]);
    expect(bearer(fakeApi.requests("GET", "/v1/me")[0])).toBe(
      "Bearer access-1",
    );
  });

  it("a refused login changes nothing", async () => {
    fakeApi.once("POST", LOGIN, () => apiError(401, "INVALID_CREDENTIALS"));
    const { manager, log } = setup();

    await expect(manager.login(credentials)).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    expect(log).toEqual([]);
    expect(manager.getUser()).toBeNull();
  });

  it("with Google sends the ID token", async () => {
    fakeApi.once("POST", "/v1/auth/google", () => json({ data: tokenPair() }));
    const { manager } = setup();

    await expect(manager.loginWithGoogle("jwt")).resolves.toEqual(buyer);
    expect(body(fakeApi.requests("POST", "/v1/auth/google")[0])).toEqual({
      id_token: "jwt",
    });
  });

  it("when the phone refuses to store the token, the session lasts until the app closes", async () => {
    answerLogin();
    const clear = jest.fn(() => Promise.resolve());
    const { manager } = setup(null, {
      tokens: {
        read: () => Promise.resolve(null),
        write: () => Promise.reject(new Error("full")),
        clear,
      },
    });

    await expect(manager.login(credentials)).resolves.toEqual(buyer);
    // The old, now used, token must not stay for the next launch.
    expect(clear).toHaveBeenCalledTimes(1);
  });
});

describe("restore", () => {
  it("is a guest without a stored token, and asks nobody", async () => {
    const { manager, states } = setup(null);
    await manager.restore();
    expect(states).toEqual([
      { status: "guest", user: null, unconfirmed: false },
    ]);
    expect(fakeApi.requests()).toHaveLength(0);
  });

  it("trades the stored token for a new pair", async () => {
    fakeApi.once("POST", REFRESH, () => json({ data: tokenPair(2) }));
    const { manager, disk } = setup("refresh-1");

    await Promise.all([manager.restore(), manager.restore()]);

    const sent = fakeApi.requests("POST", REFRESH);
    expect(sent).toHaveLength(1);
    expect(body(sent[0])).toEqual({ refresh_token: "refresh-1" });
    expect(disk.token).toBe("refresh-2");
    expect(manager.getState().status).toBe("authenticated");
  });

  it.each(["TOKEN_INVALID", "TOKEN_EXPIRED"])(
    "%s: the session is over and the token forgotten",
    async (code) => {
      fakeApi.once("POST", REFRESH, () => apiError(401, code));
      const { manager, disk, onEnd } = setup("refresh-1");

      await manager.restore();

      expect(manager.getState()).toMatchObject({
        status: "guest",
        unconfirmed: false,
      });
      expect(disk.token).toBeNull();
      expect(onEnd).not.toHaveBeenCalled();
    },
  );

  it("no network: a guest for now, the token kept, and it can run again", async () => {
    fakeApi.once("POST", REFRESH, networkDown);
    const { manager, disk } = setup("refresh-1");

    await manager.restore();
    expect(manager.getState()).toMatchObject({
      status: "guest",
      unconfirmed: true,
    });
    expect(disk.token).toBe("refresh-1");

    fakeApi.once("POST", REFRESH, () => json({ data: tokenPair(2) }));
    await manager.restore();
    expect(manager.getState().status).toBe("authenticated");

    // Logged in: there is nothing left to restore.
    await manager.restore();
    expect(fakeApi.requests("POST", REFRESH)).toHaveLength(2);
  });
});

describe("the access token of a request", () => {
  const loggedIn = async () => {
    answerLogin();
    const context = setup();
    await context.manager.login(credentials);
    return { ...context, client: createAuthClient(api, context.manager) };
  };

  it("is used as it is while it is fresh", async () => {
    const { client, advance } = await loggedIn();
    advance(900_000 - 30_000 - 1);
    await client.request("/v1/me");
    expect(fakeApi.requests("POST", REFRESH)).toHaveLength(0);
  });

  it("is replaced 30 seconds before it expires, once for many requests", async () => {
    const { client, advance, disk } = await loggedIn();
    advance(900_000 - 30_000);
    const answer = deferred();
    fakeApi.once("POST", REFRESH, answer.handler);

    const requests = [1, 2, 3].map(() => client.request("/v1/me"));
    answer.resolve(json({ data: tokenPair(2) }));
    await Promise.all(requests);

    expect(fakeApi.requests("POST", REFRESH)).toHaveLength(1);
    expect(fakeApi.requests("GET", "/v1/me").map(bearer)).toEqual([
      "Bearer access-2",
      "Bearer access-2",
      "Bearer access-2",
    ]);
    expect(disk.token).toBe("refresh-2");
  });

  it("stays in use when the refresh cannot reach the API", async () => {
    const { client, advance, manager } = await loggedIn();
    advance(900_000);
    fakeApi.once("POST", REFRESH, networkDown);
    await client.request("/v1/me");
    expect(bearer(fakeApi.requests("GET", "/v1/me")[0])).toBe(
      "Bearer access-1",
    );
    expect(manager.getState().status).toBe("authenticated");
  });

  it("a refused refresh ends the session, and the request is not sent", async () => {
    const { client, advance, manager, onEnd, disk } = await loggedIn();
    advance(900_000);
    fakeApi.once("POST", REFRESH, () => apiError(401, "TOKEN_INVALID"));

    await expect(client.request("/v1/me")).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(fakeApi.requests("GET", "/v1/me")).toHaveLength(0);
    expect(manager.getState().status).toBe("guest");
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(disk.token).toBeNull();
  });

  it("after a 401 refreshes once and sends the request again", async () => {
    answerLogin(tokenPair(1, { access_token: "revoked" }));
    fakeApi.once("POST", REFRESH, () => json({ data: tokenPair(2) }));
    const { manager } = setup();
    await manager.login(credentials);

    await createAuthClient(api, manager).request("/v1/me");

    expect(fakeApi.requests("GET", "/v1/me").map(bearer)).toEqual([
      "Bearer revoked",
      "Bearer access-2",
    ]);
    // A late 401 of the old token uses the new one, without a refresh.
    await expect(manager.refreshAfterUnauthorized("revoked")).resolves.toBe(
      "access-2",
    );
    expect(fakeApi.requests("POST", REFRESH)).toHaveLength(1);
  });

  it("is null for a guest", async () => {
    const { manager } = setup();
    await expect(manager.ensureFreshToken()).resolves.toBeNull();
    await expect(manager.refreshAfterUnauthorized("x")).resolves.toBeNull();
  });
});

describe("logout", () => {
  it("ends the session here first, then tells the server", async () => {
    answerLogin();
    const { manager, disk, onEnd } = setup();
    await manager.login(credentials);
    const answer = deferred();
    fakeApi.once("POST", "/v1/auth/logout", answer.handler);

    const done = manager.logout();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(manager.getState().status).toBe("guest");
    expect(disk.token).toBeNull();
    expect(onEnd).toHaveBeenCalledTimes(1);

    answer.resolve(noContent());
    await done;
    expect(body(fakeApi.requests("POST", "/v1/auth/logout")[0])).toEqual({
      refresh_token: "refresh-1",
    });
  });

  it("works offline", async () => {
    answerLogin();
    const { manager } = setup();
    await manager.login(credentials);
    fakeApi.once("POST", "/v1/auth/logout", networkDown);
    await expect(manager.logout()).resolves.toBeUndefined();
    expect(manager.getState().status).toBe("guest");
  });

  it("waits for a refresh on its way, so the token it revokes is the last one", async () => {
    answerLogin();
    const { manager, advance } = setup();
    await manager.login(credentials);
    advance(900_000);
    const answer = deferred();
    fakeApi.once("POST", REFRESH, answer.handler);
    fakeApi.once("POST", "/v1/auth/logout", () => noContent());

    const fresh = manager.ensureFreshToken();
    const done = manager.logout();
    answer.resolve(json({ data: tokenPair(2) }));
    await fresh;
    await done;

    expect(body(fakeApi.requests("POST", "/v1/auth/logout")[0])).toEqual({
      refresh_token: "refresh-2",
    });
  });

  it("as a guest sends nothing", async () => {
    const { manager } = setup();
    await manager.logout();
    expect(fakeApi.requests()).toHaveLength(0);
  });
});
