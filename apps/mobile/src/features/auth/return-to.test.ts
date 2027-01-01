import { describe, expect, it } from "@jest/globals";

import { loginHref, safeReturnPath } from "./return-to";

const id = "11111111-1111-4111-8111-111111111111";

describe("safeReturnPath", () => {
  it.each([
    "/checkout",
    "/wishlist",
    `/pesanan/${id}`,
    `/pesanan/${id}/pembayaran`,
    "/produk/kaos-polos-hitam",
    "/pembayaran/selesai?order_id=GS-20261030-7KQ2M9-K3D9QX",
  ])("keeps %s", (path) => {
    expect(safeReturnPath(path)).toBe(path);
  });

  it.each([
    undefined,
    "",
    "https://evil.example/masuk",
    "//evil.example",
    "goshop://masuk",
    "/masuk",
    "/checkout\nhttps://evil.example",
    `/pesanan/${id}/bayar`,
    "/pesanan/../masuk",
    "/produk/a?x=https://evil.example",
  ])("sends %s to the Akun tab", (path) => {
    expect(safeReturnPath(path)).toBe("/akun");
  });
});

describe("loginHref", () => {
  it("names the way back", () => {
    expect(loginHref("/checkout")).toEqual({
      pathname: "/masuk",
      params: { kembali: "/checkout" },
    });
  });
});
