// The app's one session: the manager wired to this phone's storage, the
// state the screens read, and the client for the buyer's own endpoints.
//
// A module-level singleton, like queryClient: an app has one buyer at a
// time, and code outside React (a mutation, the wishlist's requests) needs
// the session as much as a screen does.
import { createAuthClient } from "@goshop/shared";
import type { ApiClient, User } from "@goshop/shared";
import { create } from "zustand";

import { api } from "@/lib/api";
import {
  createSessionManager,
  RESTORING,
  type SessionState,
} from "./session-manager";
import { secureTokenStore } from "./token-store";

/**
 * What the screens may know: the status and the account, never a token. In
 * memory only, no `persist`.
 */
export const useSession = create<SessionState>()(() => RESTORING);

/** What the rest of the app does when a session starts or ends. */
export interface SessionHooks {
  onStart: (client: ApiClient, user: User) => Promise<void>;
  onEnd: () => void;
}

let hooks: SessionHooks = {
  onStart: () => Promise.resolve(),
  onEnd: () => undefined,
};

/**
 * Registers those steps (src/lib/session-wiring.ts). Registered rather
 * than imported here, so the session does not depend on the cart, and the
 * cart can depend on the session.
 */
export const setSessionHooks = (next: SessionHooks): void => {
  hooks = next;
};

export const session = createSessionManager({
  api,
  tokens: secureTokenStore,
  onChange: (state) => {
    useSession.setState(state, true);
  },
  // Read when it happens, not now: the steps are registered later.
  onStart: (client, user) => hooks.onStart(client, user),
  onEnd: () => {
    hooks.onEnd();
  },
});

/**
 * The client for the buyer's own endpoints (cart, orders, /v1/me): the
 * guest client plus `Authorization: Bearer`, refreshed when it must be
 * (packages/shared, auth-client.ts). Without a session it sends a guest's
 * request.
 */
export const authApi: ApiClient = createAuthClient(api, session);
