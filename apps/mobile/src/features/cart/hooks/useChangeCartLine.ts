import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ApiError,
  removeCartItem,
  updateCartItem,
  withLineQuantity,
} from "@goshop/shared";
import type { Cart } from "@goshop/shared";

import { authApi, session } from "@/features/auth/session";
import { api } from "@/lib/api";
import { ANSWER_NOW } from "@/lib/mutation-options";
import { queryKeys } from "@/lib/query-keys";
import type { CartKey } from "@/lib/query-keys";
import { cartQueryOf } from "../api/queries";
import { useCartStore } from "../cart-store";
import { CART_MUTATIONS, CART_SCOPE, mayWrite } from "./useAddToCart";

/** The most units one line may hold (the API's CartItemPatch). */
export const LINE_MAX_QUANTITY = 99;

interface ChangeVariables {
  variantId: string;
  /** The new quantity, or null to remove the line. */
  quantity: number | null;
  /** Whose cart it was at the press, and where it is cached. */
  owner: string | null;
  key: CartKey;
  /** The cart before this press's guess, for the rollback. */
  previous: Cart | undefined;
}

/**
 * Changes one line of the cart: a quantity (optimistic, the stepper moves
 * at the press) or its removal (not optimistic, so a failed removal can
 * say so on the line it belongs to). The rules are the storefront's
 * (apps/web, useChangeCartLine):
 *
 * - whose cart it is, is fixed at the press. If that buyer has logged out
 *   by the time it is sent, it fails instead of changing a guest cart;
 * - the guess is written at the press, synchronously, from the cache as it
 *   is then, so three quick presses on + count 2, 3, 4;
 * - an answer in the middle of a burst is dropped: it is older than the
 *   guesses after it.
 */
export const useChangeCartLine = () => {
  const client = useQueryClient();
  const isLastWrite = () =>
    client.isMutating({ mutationKey: CART_MUTATIONS }) === 1;

  const mutation = useMutation({
    ...ANSWER_NOW,
    mutationKey: [...CART_MUTATIONS, "line"],
    scope: CART_SCOPE,
    mutationFn: ({ variantId, quantity, owner }: ChangeVariables) => {
      if ((session.getUser()?.id ?? null) !== owner) {
        throw new ApiError({
          status: 401,
          code: "UNAUTHORIZED",
          message: "The session changed before this cart change was sent.",
        });
      }
      const target = owner === null ? api : authApi;
      const options =
        owner === null ? { cartToken: useCartStore.getState().token } : {};
      return quantity === null
        ? removeCartItem(target, variantId, options)
        : updateCartItem(target, variantId, { quantity }, options);
    },
    onError: (_error, { owner, key, previous, quantity }) => {
      if (quantity !== null && previous !== undefined && mayWrite(owner)) {
        client.setQueryData(key, previous);
      }
    },
    onSuccess: (cart, { owner, key }) => {
      if (mayWrite(owner) && isLastWrite()) client.setQueryData(key, cart);
    },
    onSettled: () => {
      if (isLastWrite()) {
        void client.invalidateQueries({ queryKey: queryKeys.cart.all });
      }
    },
  });

  const send = (
    variantId: string,
    quantityOf: (current: number) => number | null,
    options?: { onSuccess?: () => void },
  ) => {
    const owner = session.getUser()?.id ?? null;
    const key = cartQueryOf(owner, useCartStore.getState().token).queryKey;
    const previous = client.getQueryData(key);
    const line = previous?.lines.find((each) => each.variant_id === variantId);
    if (previous === undefined || line === undefined) return;
    const quantity = quantityOf(line.quantity);
    if (quantity !== null) {
      if (quantity < 1 || quantity > LINE_MAX_QUANTITY) return;
      void client.cancelQueries({ queryKey: key });
      client.setQueryData(key, withLineQuantity(previous, variantId, quantity));
    }
    mutation.mutate({ variantId, quantity, owner, key, previous }, options);
  };

  return {
    isPending: mutation.isPending,
    error: mutation.error,
    /** Whether the change on its way is the line's removal. */
    removing: mutation.isPending && mutation.variables.quantity === null,
    step: (variantId: string, delta: 1 | -1) => {
      send(variantId, (current) => current + delta);
    },
    /** The same quantity again accepts a changed price. */
    setQuantity: (variantId: string, quantity: number) => {
      send(variantId, () => quantity);
    },
    remove: (variantId: string, options?: { onSuccess?: () => void }) => {
      send(variantId, () => null, options);
    },
  };
};
