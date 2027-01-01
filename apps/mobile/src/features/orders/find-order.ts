import type { OrderSummary } from "@goshop/shared";

/**
 * The order a Midtrans `order_id` belongs to. GoShop names a transaction
 * `<order code>-<6 characters>` (ADR 0007), so the code is everything up
 * to that suffix. The id comes from a link anyone can write; it only picks
 * one of this buyer's own orders, and undefined is a normal answer.
 */
export const findOrder = (
  orders: readonly OrderSummary[],
  midtransOrderId: string | undefined,
): OrderSummary | undefined =>
  midtransOrderId === undefined
    ? undefined
    : orders.find(
        ({ code }) =>
          midtransOrderId === code || midtransOrderId.startsWith(`${code}-`),
      );
