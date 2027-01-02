import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  addCartItem,
  EMPTY_CART,
  isApiError,
  withAddedItem,
} from "@goshop/shared";
import type { Cart, CartItemAdd, Money } from "@goshop/shared";

import { authApi, session } from "@/features/auth/session";
import { api } from "@/lib/api";
import { ANSWER_NOW } from "@/lib/mutation-options";
import { queryKeys } from "@/lib/query-keys";
import { cartQueryOf } from "../api/queries";
import { cartTokenReady, useCartStore } from "../cart-store";

export interface AddToCartVariables {
  /** The body of POST /v1/cart/items. */
  item: CartItemAdd;
  /** The price on screen, for the guess at the subtotal. */
  unitPrice: Money;
}

/** The prefix of every write to the cart; `scope` makes them one queue. */
export const CART_MUTATIONS = ["cart"] as const;
export const CART_SCOPE = { id: "cart" } as const;

/**
 * Sends one add as whoever is at the phone now: the buyer's cart with
 * their token, or the guest's. Waits for the two things a fresh launch
 * may not know yet, the session and the stored cart token. Keeps the token
 * of a guest cart this add created. Returns the cart and whose it is.
 *
 * Used by the product page's button and by "Beli lagi" (artikel 15).
 */
export const sendAddToCart = async (
  item: CartItemAdd,
): Promise<{ cart: Cart; userId: string | null }> => {
  if (session.getState().status === "restoring") await session.restore();
  await cartTokenReady();
  const userId = session.getUser()?.id ?? null;
  if (userId !== null) {
    return { cart: (await addCartItem(authApi, item)).cart, userId };
  }
  const { token, setToken, clearToken } = useCartStore.getState();
  try {
    const added = await addCartItem(api, item, { cartToken: token });
    if (added.cartToken !== undefined) setToken(added.cartToken);
    return { cart: added.cart, userId };
  } catch (error) {
    // The guest cart is gone (cleaned up). Forget it: the next press
    // starts a new one.
    if (isApiError(error, "CART_NOT_FOUND")) clearToken();
    throw error;
  }
};

/** The cache entry of the cart an add made now would change. */
const currentCartKey = () =>
  cartQueryOf(session.getUser()?.id ?? null, useCartStore.getState().token)
    .queryKey;

/**
 * Adds a variant to the cart, optimistically: the tab's badge goes up at
 * the press. The steps are those of every optimistic update (Bab 10 on the
 * web, the heart in Bab 14): write the guess and keep a snapshot; on an
 * error put the snapshot back; on success the API's cart replaces the
 * guess; then ask once more, in the background.
 *
 * All writes to the cart share one `scope`, so they run one after another.
 * Two quick adds by a new guest would otherwise both be sent without a
 * token and create two carts.
 */
export const useAddToCart = () => {
  const client = useQueryClient();
  return useMutation({
    ...ANSWER_NOW,
    mutationKey: [...CART_MUTATIONS, "add"],
    scope: CART_SCOPE,
    mutationFn: ({ item }: AddToCartVariables) => sendAddToCart(item),

    onMutate: async ({ item, unitPrice }) => {
      const key = currentCartKey();
      const owner = session.getUser()?.id ?? null;
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData(key);
      client.setQueryData(key, (cart = EMPTY_CART) =>
        withAddedItem(cart, item, unitPrice),
      );
      return { key, owner, previous };
    },

    onError: (_error, _variables, guess) => {
      // Not into a cart whose owner has logged out: the logout removed it.
      if (guess !== undefined && mayWrite(guess.owner)) {
        client.setQueryData(guess.key, guess.previous ?? EMPTY_CART);
      }
    },

    onSuccess: ({ cart, userId }, _variables, guess) => {
      if (!mayWrite(userId)) return;
      const key = cartQueryOf(userId, useCartStore.getState().token).queryKey;
      client.setQueryData(key, cart);
      // The first add gave the guest a token, so the cart now lives under
      // another key; the guess under ["cart", "guest", null] is emptied.
      if (guess.owner === null && guess.key[2] !== key[2]) {
        client.setQueryData(guess.key, EMPTY_CART);
      }
    },

    onSettled: () => {
      // Only after the last write of a burst: an earlier answer would
      // overwrite the guess of an add still waiting its turn.
      if (client.isMutating({ mutationKey: CART_MUTATIONS }) === 1) {
        void client.invalidateQueries({ queryKey: queryKeys.cart.all });
      }
    },
  });
};

/** Whether `owner`'s cart may still be written: a guest's always. */
export const mayWrite = (owner: string | null): boolean =>
  owner === null || session.getUser()?.id === owner;
