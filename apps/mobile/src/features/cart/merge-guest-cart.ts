import { isApiError, mergeCart } from "@goshop/shared";
import type { ApiClient } from "@goshop/shared";
import type { QueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/lib/query-keys";
import { cartTokenReady, useCartStore } from "./cart-store";

/**
 * Moves the guest cart into the buyer's, right after a login or a restored
 * session and before the screens learn about it (POST /v1/cart/merge, with
 * a client that already carries the new token). So the badge changes once,
 * to the merged cart.
 *
 * - Merged: the answer is the buyer's cart and goes straight into the
 *   cache; the guest token is forgotten, since the API deleted that cart.
 * - CART_NOT_FOUND: merged before, or cleaned up. Forgotten as well.
 * - Anything else (no network): the token stays, and the next login or
 *   launch tries again. The login itself has succeeded and must not fail
 *   because of a cart.
 *
 * The API adds the quantities of a variant that is in both carts, so a
 * merge sent twice would count twice; the API prevents that by deleting
 * the guest cart in the same transaction. Never throws.
 */
export const mergeGuestCart = async (
  api: ApiClient,
  queries: QueryClient,
  userId: string,
): Promise<void> => {
  await cartTokenReady();
  const { token, clearToken } = useCartStore.getState();
  if (token === null) return;
  try {
    const cart = await mergeCart(api, token);
    queries.setQueryData(queryKeys.cart.user(userId), cart);
  } catch (error) {
    if (!isApiError(error, "CART_NOT_FOUND")) return;
  }
  clearToken();
  queries.removeQueries({ queryKey: queryKeys.cart.guest(token) });
};
