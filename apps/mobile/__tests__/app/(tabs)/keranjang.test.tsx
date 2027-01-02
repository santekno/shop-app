import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import type { CartLine } from "@goshop/shared";

import { useCartStore } from "@/features/cart/cart-store";
import { queryClient } from "@/lib/query-client";
import { apiError, fakeApi, json } from "@/test/fake-api";
import { product } from "@/test/fixtures";
import { answerEmptyCatalog, renderApp } from "@/test/router";
import { signOut } from "@/test/session";
import { cartLine, cartOf, VARIANT_ID } from "@/test/shop-fixtures";

const LINE = `/v1/cart/items/${VARIANT_ID}`;
const server = { lines: [cartLine()] };

beforeEach(async () => {
  await signOut();
  server.lines = [cartLine()];
  useCartStore.setState({ token: "tok" });
  answerEmptyCatalog();
  fakeApi.on("GET", "/v1/cart", () => json({ data: cartOf(...server.lines) }));
});
afterEach(async () => {
  await signOut();
  queryClient.clear();
  useCartStore.setState({ token: null });
});

const press = async (name: string | RegExp) => {
  await userEvent.press(await screen.findByRole("button", { name }));
};
const answerPatch = (line: Partial<CartLine>) => {
  fakeApi.once("PATCH", LINE, () => {
    server.lines = [cartLine(line)];
    return json({ data: cartOf(...server.lines) });
  });
};

describe("/keranjang", () => {
  it("the tab says how many units are in the cart", async () => {
    server.lines = [cartLine({ quantity: 3 })];
    await renderApp("/");
    expect(
      await screen.findByRole("button", {
        name: "Keranjang, 3 barang, tab, 3 of 4",
      }),
    ).toBeOnTheScreen();
  });

  it("changes a quantity, opens the product, removes the line", async () => {
    const app = await renderApp("/keranjang");
    answerPatch({ quantity: 2 });
    await press("Tambah jumlah Kaos Polos, M");
    expect(await screen.findByLabelText("Jumlah 2")).toBeOnTheScreen();
    expect(screen.getByText(/^Subtotal Rp\s?178.000$/)).toBeOnTheScreen();

    fakeApi.once("DELETE", LINE, () => {
      server.lines = [];
      return json({ data: cartOf() });
    });
    await press("Hapus Kaos Polos, M");
    expect(await screen.findByText("Keranjang masih kosong")).toBeOnTheScreen();
    await press("Lihat produk");
    await waitFor(() => {
      expect(app.getPathname()).toBe("/");
    });
  });

  it("the line opens its product", async () => {
    const app = await renderApp("/keranjang");
    fakeApi.on("GET", "/v1/products/kaos-polos", () =>
      json({ data: product("Kaos Polos") }),
    );
    await userEvent.press(
      await screen.findByRole("link", { name: "Kaos Polos, M" }),
    );
    await waitFor(() => {
      expect(app.getPathname()).toBe("/produk/kaos-polos");
    });
  });

  it("a changed price blocks checkout until the buyer accepts it", async () => {
    server.lines = [
      cartLine({
        problem: "price_changed",
        price_when_added: { amount: 80_000, currency: "IDR" },
      }),
    ];
    await renderApp("/keranjang");
    expect(
      await screen.findByText(/Harga berubah \(sebelumnya Rp\s?80.000\)/),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Lanjut ke checkout" }),
    ).toBeDisabled();
    answerPatch({});
    await press("Pakai harga baru untuk Kaos Polos, M");
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Lanjut ke checkout" }),
      ).toBeEnabled();
    });
  });

  it("too little stock: lower to what is left, and say when that fails too", async () => {
    server.lines = [
      cartLine({ problem: "insufficient_stock", quantity: 5, stock: 2 }),
    ];
    await renderApp("/keranjang");
    fakeApi.once("PATCH", LINE, () => apiError(409, "INSUFFICIENT_STOCK"));
    await press("Ubah jumlah Kaos Polos, M jadi 2");
    expect(
      await screen.findByText("Stok tidak cukup untuk jumlah ini."),
    ).toBeOnTheScreen();
  });

  it("a cart that could not be loaded can be asked for again", async () => {
    fakeApi.once("GET", "/v1/cart", () => apiError(500, "INTERNAL_ERROR"));
    await renderApp("/keranjang");
    await press("Coba lagi");
    expect(
      await screen.findByRole("link", { name: "Kaos Polos, M" }),
    ).toBeOnTheScreen();
  });
});

describe("the product page", () => {
  const open = async (stock: number) => {
    const shirt = product("Kaos Polos");
    shirt.variants = shirt.variants.map((v) => ({ ...v, stock }));
    fakeApi.on("GET", "/v1/products/kaos-polos", () => json({ data: shirt }));
    return renderApp("/produk/kaos-polos");
  };

  it("adds the chosen variant and leads to the cart", async () => {
    const app = await open(5);
    fakeApi.once("POST", "/v1/cart/items", () =>
      apiError(409, "INSUFFICIENT_STOCK"),
    );
    await press("Tambah ke keranjang");
    expect(
      await screen.findByText("Stok tidak cukup untuk jumlah ini."),
    ).toBeOnTheScreen();
    fakeApi.once("POST", "/v1/cart/items", () =>
      json({ data: cartOf(cartLine()) }),
    );
    await press("Tambah ke keranjang");
    // Beside the button, which now offers one more.
    expect(
      await screen.findByRole("button", { name: "Tambah lagi" }),
    ).toBeEnabled();
    await press("Lihat keranjang");
    await waitFor(() => {
      expect(app.getPathname()).toBe("/keranjang");
    });
  });

  it("offers nothing when it is sold out", async () => {
    await open(0);
    expect(
      await screen.findByRole("button", { name: "Stok habis" }),
    ).toBeDisabled();
  });
});
