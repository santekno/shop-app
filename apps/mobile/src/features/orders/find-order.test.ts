import { describe, expect, it } from "@jest/globals";

import { orderSummary } from "@/test/shop-fixtures";
import { findOrder } from "./find-order";

describe("findOrder", () => {
  const mine = orderSummary({ code: "GS-20261030-7KQ2M9" });

  it("finds the order by its code, with or without Midtrans' suffix", () => {
    expect(findOrder([mine], "GS-20261030-7KQ2M9-K3D9QX")).toBe(mine);
    expect(findOrder([mine], "GS-20261030-7KQ2M9")).toBe(mine);
  });

  it("finds nothing for another order, a longer code or no id", () => {
    expect(findOrder([mine], "GS-20261030-AAAAAA-K3D9QX")).toBeUndefined();
    expect(findOrder([mine], "GS-20261030-7KQ2M9X-K3D9QX")).toBeUndefined();
    expect(findOrder([mine], undefined)).toBeUndefined();
  });
});
