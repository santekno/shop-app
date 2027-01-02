import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { focusManager } from "@tanstack/react-query";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { POLL_LIMIT_MS } from "@goshop/shared";
import type { Order } from "@goshop/shared";

import { queryClient } from "@/lib/query-client";
import { apiError, fakeApi, json } from "@/test/fake-api";
import { scrollView } from "@/test/list";
import { answerEmptyCatalog, renderApp } from "@/test/router";
import { signIn, signOut } from "@/test/session";
import {
  cartLine,
  cartOf,
  order,
  ORDER_ID,
  orderSummary,
  payment,
} from "@/test/shop-fixtures";

const ORDER = `/v1/orders/${ORDER_ID}`;
const server: { order: Order } = { order: order() };

const press = async (name: string | RegExp) => {
  await userEvent.press(await screen.findByRole("button", { name }));
};

beforeEach(async () => {
  server.order = order();
  answerEmptyCatalog();
  await signIn();
  fakeApi.on("GET", "/v1/cart", () => json({ data: cartOf(cartLine()) }));
  fakeApi.on("GET", ORDER, () => json({ data: server.order }));
});

afterEach(async () => {
  await signOut();
  queryClient.clear();
  focusManager.setFocused(undefined);
  jest.restoreAllMocks();
});

describe("/pesanan", () => {
  const first = orderSummary({ code: "GS-1" });
  const second = orderSummary({
    id: "55555555-5555-4555-8555-555555555555",
    code: "GS-2",
    status: "completed",
  });
  const pages = (next: () => Response) => {
    fakeApi.on("GET", "/v1/orders", ({ url }) =>
      url.searchParams.has("cursor")
        ? next()
        : json({ data: [first], page: { next_cursor: "c2" } }),
    );
  };

  it("lists the orders, loads the next page, and opens one", async () => {
    pages(() => json({ data: [second], page: { next_cursor: null } }));
    const app = await renderApp("/pesanan");
    await screen.findByRole("link", { name: /^Pesanan GS-1, Menunggu/ });
    expect(
      await screen.findByRole("link", { name: /^Pesanan GS-2, Selesai/ }),
    ).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("link", { name: /GS-1/ }));
    await waitFor(() => {
      expect(app.getPathname()).toBe(`/pesanan/${ORDER_ID}`);
    });
  });

  it("a next page that failed is a button, not a loop", async () => {
    let fail = true;
    pages(() =>
      fail
        ? apiError(500, "INTERNAL_ERROR")
        : json({ data: [second], page: { next_cursor: null } }),
    );
    await renderApp("/pesanan");
    const again = await screen.findByRole("button", {
      name: "Gagal memuat. Coba lagi",
    });
    expect(scrollView()).toBeTruthy();
    const asked = fakeApi.requests("GET", "/v1/orders").length;
    fail = false;
    await userEvent.press(again);
    await screen.findByRole("link", { name: /GS-2/ });
    expect(fakeApi.requests("GET", "/v1/orders")).toHaveLength(asked + 1);
  });

  it("says when there are none, and when it could not ask", async () => {
    fakeApi.once("GET", "/v1/orders", () => apiError(500, "INTERNAL_ERROR"));
    fakeApi.on("GET", "/v1/orders", () =>
      json({ data: [], page: { next_cursor: null } }),
    );
    const app = await renderApp("/pesanan");
    await press("Coba lagi");
    expect(await screen.findByText("Belum ada pesanan")).toBeOnTheScreen();
    await press("Lihat produk");
    await waitFor(() => {
      expect(app.getPathname()).toBe("/");
    });
  });
});

describe("/pesanan/[id]", () => {
  it("shows the order's own copy of everything", async () => {
    server.order = order({
      status: "shipped",
      paid_at: "2026-10-30T01:00:00Z",
      shipped_at: "2026-10-31T01:00:00Z",
      voucher_code: "HEMAT10",
      shipping: {
        ...order().shipping,
        courier: "jnt",
        tracking_number: "JX123",
      },
    });
    await renderApp(`/pesanan/${ORDER_ID}`);
    // The status, and the moment it happened.
    expect(await screen.findAllByText("Dikirim")).toHaveLength(2);
    expect(screen.getByText("J&T Express REG")).toBeOnTheScreen();
    expect(screen.getByText("Resi JX123")).toBeOnTheScreen();
    expect(screen.getByText("Diskon HEMAT10")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /[Bb]ayar/ })).toBeNull();
  });

  it("somebody else's order is not found", async () => {
    fakeApi.once("GET", ORDER, () => apiError(404, "NOT_FOUND"));
    await renderApp(`/pesanan/${ORDER_ID}`);
    expect(
      await screen.findByText("Pesanan ini tidak ditemukan."),
    ).toBeOnTheScreen();
  });

  it("can be asked for again after a failure", async () => {
    fakeApi.once("GET", ORDER, () => apiError(500, "INTERNAL_ERROR"));
    await renderApp(`/pesanan/${ORDER_ID}`);
    await press("Coba lagi");
    expect(await screen.findByText("JNE REG")).toBeOnTheScreen();
  });

  it("an unpaid order can be paid from here", async () => {
    fakeApi.on("POST", `${ORDER}/pay`, () => json({ data: payment() }));
    const app = await renderApp(`/pesanan/${ORDER_ID}`);
    await press("Bayar sekarang");
    await waitFor(() => {
      expect(app.getPathname()).toBe(`/pesanan/${ORDER_ID}/bayar`);
    });
  });
});

describe("'Beli lagi'", () => {
  it("puts everything in the cart and goes there", async () => {
    fakeApi.once("POST", "/v1/cart/items", () =>
      json({ data: cartOf(cartLine()) }),
    );
    const app = await renderApp(`/pesanan/${ORDER_ID}`);
    await press("Beli lagi");
    await waitFor(() => {
      expect(app.getPathname()).toBe("/keranjang");
    });
  });

  it("says what could not be added, and stays", async () => {
    const [item] = order().items;
    if (item === undefined) throw new Error("no item");
    server.order = order({
      items: [
        item,
        { ...item, id: "item-2", product_name: "Topi", variant_name: "L" },
      ],
    });
    fakeApi.once("POST", "/v1/cart/items", () =>
      json({ data: cartOf(cartLine()) }),
    );
    fakeApi.once("POST", "/v1/cart/items", () =>
      apiError(409, "VARIANT_UNAVAILABLE"),
    );
    const app = await renderApp(`/pesanan/${ORDER_ID}`);
    await press("Beli lagi");
    expect(
      await screen.findByText("1 dari 2 barang masuk ke keranjang."),
    ).toBeOnTheScreen();
    expect(screen.getByText("Topi (L): sudah tidak dijual")).toBeOnTheScreen();
    await press("Lihat keranjang");
    await waitFor(() => {
      expect(app.getPathname()).toBe("/keranjang");
    });
  });
});

describe("/pesanan/[id]/pembayaran", () => {
  const PATH = `/pesanan/${ORDER_ID}/pembayaran`;
  const asked = () => fakeApi.requests("GET", ORDER).length;
  const pass = (ms: number) =>
    act(async () => {
      await jest.advanceTimersByTimeAsync(ms);
    });

  it("asks again until the order is paid, and then no more", async () => {
    await renderApp(PATH);
    await screen.findByText("Menunggu pembayaran.");
    const before = asked();
    await pass(2_000);
    expect(asked()).toBe(before + 1);

    server.order = order({ status: "paid", paid_at: "2026-10-30T01:00:00Z" });
    await pass(3_000);
    await screen.findByText("Pembayaran diterima. Terima kasih!");
    const after = asked();
    await pass(60_000);
    expect(asked()).toBe(after);
  });

  it("asks nothing in the background, and at once when the buyer is back", async () => {
    await renderApp(PATH);
    await screen.findByText("Menunggu pembayaran.");
    await act(() => {
      focusManager.setFocused(false);
    });
    const before = asked();
    await pass(60_000);
    expect(asked()).toBe(before);
    await act(() => {
      focusManager.setFocused(true);
    });
    await pass(0);
    expect(asked()).toBeGreaterThan(before);
  });

  it("stops after 15 minutes and offers to check again", async () => {
    await renderApp(PATH);
    await screen.findByText("Menunggu pembayaran.");
    await pass(POLL_LIMIT_MS + 60_000);
    expect(
      screen.getByText("Pemeriksaan otomatis berhenti."),
    ).toBeOnTheScreen();
    const before = asked();
    await press("Periksa lagi");
    await pass(0);
    expect(asked()).toBeGreaterThan(before);
    expect(
      await screen.findByText("Status diperiksa otomatis."),
    ).toBeOnTheScreen();
  });

  it.each([
    [
      order({
        latest_payment: {
          status: "denied",
          expires_at: "2026-10-31T00:00:00Z",
          updated_at: "2026-10-30T00:00:00Z",
        },
      }),
      /Pembayaran ditolak/,
    ],
    [
      order({ payment_expires_at: "2020-01-01T00:00:00Z" }),
      /Batas waktu pembayaran sudah lewat/,
    ],
    [
      order({ status: "cancelled", cancel_reason: "payment_expired" }),
      /Waktu pembayaran habis/,
    ],
    [
      order({ status: "cancelled", cancel_reason: "buyer_cancelled" }),
      /Pesanan ini dibatalkan/,
    ],
  ])("says what happened: case %#", async (state, text) => {
    server.order = state;
    await renderApp(PATH);
    expect(await screen.findByText(text)).toBeOnTheScreen();
  });

  it("leads to the order", async () => {
    const app = await renderApp(PATH);
    await press("Lihat rincian pesanan");
    await waitFor(() => {
      expect(app.getPathname()).toBe(`/pesanan/${ORDER_ID}`);
    });
  });
});

describe("goshop://pembayaran/selesai", () => {
  const history = (...orders: ReturnType<typeof orderSummary>[]) => {
    fakeApi.on("GET", "/v1/orders", () =>
      json({ data: orders, page: { next_cursor: null } }),
    );
  };

  it("opens the order's payment screen, and ignores what the link claims", async () => {
    history(orderSummary());
    const app = await renderApp(
      "/pembayaran/selesai?order_id=GS-20261030-7KQ2M9-K3D9QX&transaction_status=settlement",
    );
    await waitFor(() => {
      expect(app.getPathname()).toBe(`/pesanan/${ORDER_ID}/pembayaran`);
    });
    expect(await screen.findByText("Menunggu pembayaran.")).toBeOnTheScreen();
  });

  it("an order that is not this buyer's leads to the history", async () => {
    history();
    const app = await renderApp("/pembayaran/selesai?order_id=GS-X-AAAAAA");
    await waitFor(() => {
      expect(app.getPathname()).toBe("/pesanan");
    });
  });

  it("can try again when it could not ask", async () => {
    fakeApi.once("GET", "/v1/orders", () => apiError(500, "INTERNAL_ERROR"));
    history(orderSummary());
    const app = await renderApp(
      "/pembayaran/selesai?order_id=GS-20261030-7KQ2M9-K3D9QX",
    );
    await press("Coba lagi");
    await waitFor(() => {
      expect(app.getPathname()).toBe(`/pesanan/${ORDER_ID}/pembayaran`);
    });
  });
});
