// Logging in for a test, through the real session (src/features/auth): the
// fake network answers, the fake Keychain stores. Every request the test
// then makes as the buyer carries "Bearer access-1".
import type { TokenPair, User } from "@goshop/shared";
import { act } from "@testing-library/react-native";

import { session } from "@/features/auth/session";
import { fakeApi, json, noContent } from "./fake-api";

export const buyer: User = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "budi@example.com",
  name: "Budi Santoso",
  phone: null,
  role: "buyer",
  email_verified: true,
  created_at: "2026-10-01T00:00:00Z",
};

/** The pair number `n`: access-1/refresh-1, access-2/refresh-2 … */
export const tokenPair = (
  n = 1,
  overrides: Partial<TokenPair> = {},
): TokenPair => ({
  access_token: `access-${String(n)}`,
  token_type: "Bearer",
  expires_in: 900,
  refresh_token: `refresh-${String(n)}`,
  refresh_expires_in: 2_592_000,
  user: buyer,
  ...overrides,
});

export const signIn = async (user: User = buyer): Promise<void> => {
  fakeApi.once("POST", "/v1/auth/login", () =>
    json({ data: tokenPair(1, { user }) }),
  );
  await act(async () => {
    await session.login({ email: user.email, password: "rahasia123" });
  });
};

/** Ends the session and forgets it; call it in afterEach after signIn. */
export const signOut = async (): Promise<void> => {
  fakeApi.once("POST", "/v1/auth/logout", () => noContent());
  await act(async () => {
    await session.logout();
  });
  // Runs after jest.setup.ts's own reset, so it cleans up after itself.
  fakeApi.reset();
};
