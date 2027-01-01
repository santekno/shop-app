// What the rest of the app does when a session starts or ends. Imported
// once, for its effect, by app/_layout.tsx.
import { onlineManager } from "@tanstack/react-query";

import { forgetGoogleAccount } from "@/features/auth/google";
import { session, setSessionHooks } from "@/features/auth/session";
import { mergeGuestCart } from "@/features/cart/merge-guest-cart";
import { useRecentStore } from "@/features/recent/store";
import { queryClient } from "./query-client";
import { queryKeys } from "./query-keys";

setSessionHooks({
  onStart: (client, user) => mergeGuestCart(client, queryClient, user.id),
  onEnd: () => {
    // The next person at this phone must not see any of it. Removed, not
    // invalidated: an invalidated entry stays on screen until the refetch.
    queryClient.removeQueries({ queryKey: queryKeys.wishlist.all });
    queryClient.removeQueries({ queryKey: queryKeys.cart.users });
    queryClient.removeQueries({ queryKey: queryKeys.account.all });
    // Not the account's data, but it shows what the last buyer looked at.
    useRecentStore.getState().clear();
    void forgetGoogleAccount();
  },
});

/**
 * Restores the session at start-up, and again when the network comes back
 * if the first try could not reach the API. Returns the clean-up.
 */
export const startSession = (): (() => void) => {
  void session.restore();
  return onlineManager.subscribe((online) => {
    if (online && session.getState().unconfirmed) void session.restore();
  });
};
