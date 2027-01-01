// The buyer's session, without React: who is logged in, the two tokens,
// and the one rule that is easy to break (one refresh at a time). The
// phone's counterpart of apps/web/src/features/auth/session-manager.ts.
//
// What differs from the web, and why:
//
// - The refresh token is ours to keep (token-store.ts). In a browser an
//   HttpOnly cookie holds it and JavaScript never sees it.
// - There are no tabs, so no cross-tab lock: every token operation runs
//   through one queue in this module.
// - The phone is often offline when the app opens. "I could not ask" is
//   not "logged out": the token stays, and `restore` can run again.
// - Logging out works offline: the token is deleted from the phone at
//   once, and the server is told if it can be reached.
import {
  ApiError,
  googleLogin,
  isApiError,
  login,
  logout,
  refreshTokens,
  withAccessToken,
} from "@goshop/shared";
import type {
  ApiClient,
  LoginRequest,
  TokenPair,
  TokenSource,
  User,
} from "@goshop/shared";

import type { TokenStore } from "./token-store";

/**
 * - `restoring`: the app has just started and the stored token has not
 *   been tried yet;
 * - `guest`: nobody is logged in, or nobody we could confirm
 *   (`unconfirmed`: there is a stored token, but the API did not answer);
 * - `authenticated`: `user` is logged in.
 */
export type SessionState =
  | { status: "restoring"; user: null; unconfirmed: false }
  | { status: "guest"; user: null; unconfirmed: boolean }
  | { status: "authenticated"; user: User; unconfirmed: false };

export const RESTORING: SessionState = {
  status: "restoring",
  user: null,
  unconfirmed: false,
};

const guest = (unconfirmed = false): SessionState => ({
  status: "guest",
  user: null,
  unconfirmed,
});

export interface SessionManagerOptions {
  /** The app's guest client (src/lib/api.ts). */
  api: ApiClient;
  tokens: TokenStore;
  onChange: (state: SessionState) => void;
  /**
   * Runs after a login or a restore, before the session is published, with
   * a client that already sends the new token: the guest cart is merged
   * here (artikel 07). It must not throw.
   */
  onStart?: (client: ApiClient, user: User) => Promise<void>;
  /** After the session ended: forget the buyer's data on this phone. */
  onEnd?: () => void;
  /** The clock in milliseconds; tests pass their own. */
  now?: () => number;
}

/**
 * How early before it expires an access token is replaced: 30 seconds, or
 * half its lifetime when that is shorter. The same margin as the web.
 */
export const refreshMarginMs = (lifetimeMs: number): number =>
  Math.min(30_000, lifetimeMs / 2);

/** A refused refresh token: the session is over, the buyer logs in again. */
const endsSession = (error: unknown): boolean =>
  isApiError(error, "TOKEN_INVALID", "TOKEN_EXPIRED", "UNAUTHORIZED");

/** What a request gets when its session ended just before it was sent. */
const sessionEndedError = (): ApiError =>
  new ApiError({
    status: 401,
    code: "UNAUTHORIZED",
    message: "The session ended before the request was sent.",
  });

interface Live {
  user: User;
  accessToken: string;
  refreshToken: string;
  /** When to replace the access token, in now()'s milliseconds. */
  refreshAt: number;
}

export const createSessionManager = ({
  api,
  tokens,
  onChange,
  onStart,
  onEnd,
  now = Date.now,
}: SessionManagerOptions) => {
  let live: Live | null = null;
  let state: SessionState = RESTORING;
  let refreshing: Promise<string | null> | null = null;
  let restoring: Promise<void> | null = null;

  // Every operation that reads or replaces the refresh token waits for the
  // one before it. Two refreshes with the same token are what the API
  // treats as theft: it revokes the whole session (ADR 0005).
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task);
    queue = run.catch(() => undefined);
    return run;
  };

  const publish = (next: SessionState) => {
    state = next;
    onChange(next);
  };

  /**
   * Keeps a pair the API has just issued. The refresh token goes to the
   * secure store BEFORE anything uses the pair: from this moment the old
   * one is worthless, and an app killed in between must find the new one.
   */
  const accept = async (pair: TokenPair): Promise<Live> => {
    try {
      await tokens.write(pair.refresh_token);
    } catch {
      // The phone would not store it. The old token must not stay either:
      // the next launch would present a used token, and the API would
      // take that for a theft. This session lives until the app closes.
      await tokens.clear();
    }
    const lifetimeMs = pair.expires_in * 1000;
    return {
      user: pair.user,
      accessToken: pair.access_token,
      refreshToken: pair.refresh_token,
      refreshAt: now() + lifetimeMs - refreshMarginMs(lifetimeMs),
    };
  };

  /** A new session, from a login or a restore: merge, then publish. */
  const start = async (pair: TokenPair): Promise<User> => {
    const next = await accept(pair);
    await onStart?.(
      withAccessToken(api, () => next.accessToken),
      next.user,
    );
    live = next;
    publish({
      status: "authenticated",
      user: next.user,
      unconfirmed: false,
    });
    return next.user;
  };

  const end = async () => {
    const wasLoggedIn = live !== null;
    live = null;
    await tokens.clear();
    publish(guest());
    if (wasLoggedIn) onEnd?.();
  };

  /**
   * One refresh at a time: whoever asks while one is on its way gets the
   * same promise. Resolves to the new access token, or to null when the
   * session is over. Rejects when the API could not be asked; the session
   * stays, because the token may still be good.
   *
   * It may also be used up: when the API rotated it and only the answer
   * was lost, the next refresh is refused and the buyer logs in again.
   * That is the price of rotation without a grace window (ADR 0005).
   */
  const refresh = (): Promise<string | null> => {
    refreshing ??= inTurn(async () => {
      if (live === null) return null;
      try {
        live = await accept(await refreshTokens(api, live.refreshToken));
      } catch (error) {
        if (!endsSession(error)) throw error;
        await end();
        return null;
      }
      publish({
        status: "authenticated",
        user: live.user,
        unconfirmed: false,
      });
      return live.accessToken;
    }).finally(() => {
      refreshing = null;
    });
    return refreshing;
  };

  const signIn = (ask: () => Promise<TokenPair>): Promise<User> =>
    inTurn(async () => start(await ask()));

  const tokenSource: TokenSource = {
    ensureFreshToken: async () => {
      if (live === null) return null;
      const token = live.accessToken;
      if (now() < live.refreshAt) return token;
      let fresh: string | null;
      try {
        fresh = await refresh();
      } catch {
        // Could not ask. The current token may still be good; the 401
        // path is the second chance.
        return token;
      }
      if (fresh === null) throw sessionEndedError();
      return fresh;
    },
    refreshAfterUnauthorized: async (staleToken) => {
      // Another request has refreshed since this one was sent.
      if (live !== null && live.accessToken !== staleToken) {
        return live.accessToken;
      }
      return refresh();
    },
  };

  return {
    ...tokenSource,
    getState: (): SessionState => state,
    getUser: (): User | null => live?.user ?? null,
    getAccessToken: (): string | null => live?.accessToken ?? null,

    /**
     * Tries the stored token. Called at start-up, and again when the phone
     * is back online after a start-up that could not ask. Calls while one
     * is running share it; once logged in it does nothing. Never rejects.
     */
    restore: (): Promise<void> => {
      restoring ??= inTurn(async () => {
        if (live !== null) return;
        const stored = await tokens.read();
        if (stored === null) {
          publish(guest());
          return;
        }
        try {
          await start(await refreshTokens(api, stored));
        } catch (error) {
          if (endsSession(error)) {
            await tokens.clear();
            publish(guest());
          } else {
            publish(guest(true));
          }
        }
      }).finally(() => {
        restoring = null;
      });
      return restoring;
    },

    login: (credentials: LoginRequest) => signIn(() => login(api, credentials)),
    loginWithGoogle: (idToken: string) =>
      signIn(() => googleLogin(api, { id_token: idToken })),

    /**
     * Ends the session on this phone, always, and on the server when it
     * answers. Offline, the server's copy lives on until it expires, but
     * nobody holds the token any more: this phone had the only one.
     */
    logout: (): Promise<void> =>
      inTurn(async () => {
        const token = live?.refreshToken;
        await end();
        if (token === undefined) return;
        try {
          await logout(api, token);
        } catch {
          // See above.
        }
      }),
  };
};

export type SessionManager = ReturnType<typeof createSessionManager>;
