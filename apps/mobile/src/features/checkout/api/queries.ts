import { queryOptions } from "@tanstack/react-query";
import {
  getShippingQuotes,
  listAddresses,
  previewCheckout,
} from "@goshop/shared";
import type { Cart, CheckoutPreviewRequest } from "@goshop/shared";

import { authApi } from "@/features/auth/session";
import { queryKeys } from "@/lib/query-keys";

/** The buyer's addresses, the default first. */
export const addressesQuery = (userId: string) =>
  queryOptions({
    queryKey: queryKeys.account.addresses(userId),
    queryFn: ({ signal }) => listAddresses(authApi, { signal }),
  });

/** What each courier asks to bring this cart to one address. */
export const shippingQuotesQuery = (userId: string, addressId: string) =>
  queryOptions({
    queryKey: queryKeys.account.quotes(userId, addressId),
    queryFn: ({ signal }) => getShippingQuotes(authApi, addressId, { signal }),
  });

/**
 * The order as checkout would price it now. A query although it is a POST:
 * it writes nothing, and the same choice should hit the same cache entry.
 * The cart is not sent (the API reads the buyer's own) but it is part of
 * the key: another cart is another price.
 */
export const previewQuery = (
  userId: string,
  cart: string,
  choice: CheckoutPreviewRequest,
) =>
  queryOptions({
    queryKey: queryKeys.account.preview(userId, cart, choice),
    queryFn: ({ signal }) => previewCheckout(authApi, choice, { signal }),
  });

/** What the price depends on in the cart, as text for the key. */
export const cartSignature = (cart: Cart | undefined): string =>
  (cart?.lines ?? [])
    .map(
      (line) =>
        `${line.variant_id}:${String(line.quantity)}:${String(line.price_when_added.amount)}`,
    )
    .join(",");
