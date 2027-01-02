import { describe, expect, it, jest } from "@jest/globals";
import { ApiError } from "@goshop/shared";
import type { OrderItem } from "@goshop/shared";

import { reorder } from "./reorder";

const line = (variant_id: string, quantity = 1): OrderItem => ({
  id: `item-${variant_id}`,
  variant_id,
  product_name: "Kaos Polos",
  variant_name: "M",
  sku: "KAOS-M",
  unit_price: { amount: 89_000, currency: "IDR" },
  quantity,
  line_total: { amount: 89_000 * quantity, currency: "IDR" },
});
const refusal = (code: string, details: Record<string, unknown> = {}) =>
  new ApiError({ status: 409, code, message: "x", details });

describe("reorder", () => {
  it("adds every line in order, with its quantity", async () => {
    const add = jest.fn(() => Promise.resolve());
    const results = await reorder([line("a", 2), line("b")], add);
    expect(add.mock.calls).toEqual([
      [{ variant_id: "a", quantity: 2 }],
      [{ variant_id: "b", quantity: 1 }],
    ]);
    expect(results.map((r) => r.problem)).toEqual([null, null]);
  });

  it.each([
    [refusal("VARIANT_UNAVAILABLE"), "sudah tidak dijual"],
    [refusal("INSUFFICIENT_STOCK", { available: 2 }), "stok tersisa 2"],
    [refusal("INSUFFICIENT_STOCK", { available: 0 }), "stok habis"],
    [refusal("QUANTITY_LIMIT"), "sudah 99 buah di keranjang"],
    [refusal("CART_FULL"), "keranjang penuh"],
  ])(
    "a line that cannot be bought does not stop the next: %s",
    async (error, text) => {
      const add = jest
        .fn<() => Promise<void>>()
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce(undefined);
      const results = await reorder([line("a"), line("b")], add);
      expect(results.map((r) => r.problem)).toEqual([text, null]);
    },
  );

  it("stops on an error that is not about the line", async () => {
    const add = jest
      .fn<() => Promise<void>>()
      .mockRejectedValue(refusal("NETWORK_ERROR"));
    await expect(reorder([line("a"), line("b")], add)).rejects.toMatchObject({
      code: "NETWORK_ERROR",
    });
    expect(add).toHaveBeenCalledTimes(1);
  });
});
