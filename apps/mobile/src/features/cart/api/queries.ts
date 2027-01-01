import { queryOptions } from "@tanstack/react-query";
import { EMPTY_CART, getCart, isApiError } from "@goshop/shared";
import type { Cart } from "@goshop/shared";

import { authApi } from "@/features/auth/session";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { useCartStore } from "../cart-store";

/**
 * A guest's cart. Without a token there is no cart yet, so the answer is
 * an empty one and no request is made. CART_NOT_FOUND means the API
 * cleaned the cart up: the token is forgotten, and the cart is empty.
 */
export const guestCartQuery = (token: string | null) =>
  queryOptions({
    queryKey: queryKeys.cart.guest(token),
    queryFn: async ({ signal }): Promise<Cart> => {
      if (token === null) return EMPTY_CART;
      try {
        return await getCart(api, { cartToken: token, signal });
      } catch (error) {
        if (!isApiError(error, "CART_NOT_FOUND")) throw error;
        useCartStore.getState().clearToken();
        return EMPTY_CART;
      }
    },
  });

/** The logged-in buyer's cart: the API finds it by the access token. */
export const userCartQuery = (userId: string) =>
  queryOptions({
    queryKey: queryKeys.cart.user(userId),
    queryFn: ({ signal }): Promise<Cart> => getCart(authApi, { signal }),
  });

/** The cart of `userId`, or of this phone's guest. */
export const cartQueryOf = (userId: string | null, token: string | null) =>
  userId === null ? guestCartQuery(token) : userCartQuery(userId);
