import { useQuery } from "@tanstack/react-query";
import type { Cart } from "@goshop/shared";

import { useSession } from "@/features/auth/session";
import { cartQueryOf } from "../api/queries";
import { useCartStore } from "../cart-store";

/**
 * The buyer's cart: their own after a login, the guest's before. Nothing
 * is fetched while the session is being restored, because nobody knows yet
 * whose cart to show. `select` picks a part, and the component re-renders
 * only when that part changes; pass a function defined once.
 */
export const useCart = <T = Cart>(select?: (cart: Cart) => T) => {
  const { status, user } = useSession();
  const token = useCartStore((state) => state.token);
  return useQuery({
    ...cartQueryOf(user?.id ?? null, token),
    select,
    enabled: status !== "restoring",
  });
};

const itemCount = (cart: Cart) => cart.item_count;

/** How many units are in the cart, for the tab's badge; 0 while unknown. */
export const useCartCount = (): number => useCart(itemCount).data ?? 0;
