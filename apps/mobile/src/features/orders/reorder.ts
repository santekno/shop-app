import { isApiError } from "@goshop/shared";
import type { OrderItem } from "@goshop/shared";

/** What became of one line of the old order. */
export interface ReorderResult {
  item: OrderItem;
  /** null when it is in the cart; otherwise why it is not. */
  problem: string | null;
}

const problemText = (error: unknown): string | null => {
  if (isApiError(error, "VARIANT_UNAVAILABLE", "NOT_FOUND")) {
    return "sudah tidak dijual";
  }
  if (isApiError(error, "INSUFFICIENT_STOCK")) {
    const { available } = error.details;
    return typeof available === "number" && available > 0
      ? `stok tersisa ${String(available)}`
      : "stok habis";
  }
  if (isApiError(error, "QUANTITY_LIMIT")) {
    return "sudah 99 buah di keranjang";
  }
  if (isApiError(error, "CART_FULL")) return "keranjang penuh";
  return null;
};

/**
 * Puts an old order's lines back into the cart, one at a time and in order
 * (the API has no "add many", and the cart is one row to lock).
 *
 * A line that cannot be bought any more does not stop the others: it comes
 * back with its reason, and the screen shows it. An error that is not
 * about the line (no network, an ended session) is thrown: the lines after
 * it would fail the same way. Quantities are never lowered silently.
 *
 * Prices are today's. The old order keeps its own; the cart shows what
 * buying again costs.
 */
export const reorder = async (
  items: readonly OrderItem[],
  add: (item: { variant_id: string; quantity: number }) => Promise<unknown>,
): Promise<ReorderResult[]> => {
  const results: ReorderResult[] = [];
  for (const item of items) {
    try {
      await add({ variant_id: item.variant_id, quantity: item.quantity });
      results.push({ item, problem: null });
    } catch (error) {
      const problem = problemText(error);
      if (problem === null) throw error;
      results.push({ item, problem });
    }
  }
  return results;
};
