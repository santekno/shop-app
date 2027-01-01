// The whole way from a guest's cart to a paid order, through the real
// router, and the ways it goes wrong.
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { onlineManager } from "@tanstack/react-query";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { Linking } from "react-native";

import { useCartStore } from "@/features/cart/cart-store";
import { useConfirmSettings } from "@/features/confirm/settings";
import { queryClient } from "@/lib/query-client";
import {
  apiError,
  deferred,
  fakeApi,
  json,
  networkDown,
} from "@/test/fake-api";
import type { FakeRequest } from "@/test/fake-api";
import {
  authenticateAsync,
  hasHardwareAsync,
  isEnrolledAsync,
} from "@/test/mocks/local-authentication";
import { answerEmptyCatalog, renderApp } from "@/test/router";
import { signIn, signOut, tokenPair } from "@/test/session";
import {
  address,
  cartLine,
  cartOf,
  order,
  ORDER_ID,
  payment,
  preview,
  quote,
  SNAP_URL,
} from "@/test/shop-fixtures";

const CHECKOUT = "/v1/checkout";
const PAY = `/v1/orders/${ORDER_ID}/pay`;
const cart = cartOf(cartLine({ quantity: 2 }));

const press = async (name: string | RegExp) => {
  await userEvent.press(await screen.findByRole("button", { name }));
};
const choose = async (name: RegExp) => {
  await userEvent.press(await screen.findByRole("radio", { name }));
};
const sent = (request: FakeRequest | undefined) =>
  JSON.parse(request?.init.body as string) as unknown;
const keyOf = (request: FakeRequest) =>
  new Headers(request.init.headers).get("Idempotency-Key");

/** What the server holds; the handlers answer from it. */
const server = { cart, order: order(), addresses: [address()] };

beforeEach(() => {
  server.cart = cart;
  server.order = order();
  server.addresses = [address()];
  answerEmptyCatalog();
  fakeApi.on("GET", "/v1/cart", () => json({ data: server.cart }));
  fakeApi.on("GET", "/v1/me/addresses", () => json({ data: server.addresses }));
  fakeApi.on("GET", "/v1/checkout/shipping-quotes", () =>
    json({
      data: {
        weight_grams: 400,
        quotes: [quote(), quote({ courier: "jnt", courier_name: "J&T" })],
      },
    }),
  );
  fakeApi.on("POST", "/v1/checkout/preview", (request) => {
    const choice = sent(request) as { courier?: string; voucher_code?: string };
    return json({
      data: preview(server.cart, {
        shipping: choice.courier === undefined ? null : quote(),
        ...(choice.voucher_code === undefined
          ? {}
          : {
              discount: 10_000,
              voucher: {
                code: choice.voucher_code,
                kind: "fixed",
                value: 10_000,
                max_discount: null,
              },
            }),
      }),
    });
  });
  fakeApi.on("GET", `/v1/orders/${ORDER_ID}`, () =>
    json({ data: server.order }),
  );
  fakeApi.on("GET", "/v1/orders", () =>
    json({ data: [], page: { next_cursor: null } }),
  );
  fakeApi.on("POST", PAY, () => json({ data: payment() }, 201));
});

afterEach(async () => {
  await signOut();
  queryClient.clear();
  onlineManager.setOnline(true);
  useCartStore.setState({ token: null });
  useConfirmSettings.setState({ enabled: false });
  jest.restoreAllMocks();
});

const acceptOrder = () => {
  fakeApi.once("POST", CHECKOUT, () => {
    server.cart = cartOf();
    return json({ data: server.order }, 201);
  });
};

const openCheckout = async () => {
  await signIn();
  const app = await renderApp("/checkout");
  await choose(/^JNE Reguler/);
  return app;
};

const PLACE = "Buat pesanan & bayar";
const webView = () => {
  const [view] = screen.container.queryAll((i) => i.type === "WebView");
  if (view === undefined) throw new Error("no payment page");
  return view.props as {
    source: { uri: string };
    originWhitelist: string[];
    onShouldStartLoadWithRequest: (r: {
      url: string;
      isTopFrame: boolean;
    }) => boolean;
    onNavigationStateChange: (s: { url: string }) => void;
    onError: () => void;
  };
};
const FINISH =
  "https://shop.example.com/pembayaran/selesai?order_id=x&transaction_status=settlement";

describe("from a guest's cart to a paid order", () => {
  it("logs in on the way, merges the cart, pays, and believes only the API", async () => {
    useCartStore.setState({ token: "guest" });
    const app = await renderApp("/keranjang");
    await press("Lanjut ke checkout");
    await waitFor(() => {
      expect(app.getPathname()).toBe("/masuk");
    });

    fakeApi.once("POST", "/v1/auth/login", () => json({ data: tokenPair() }));
    fakeApi.once("POST", "/v1/cart/merge", () => json({ data: cart }));
    await userEvent.type(screen.getByLabelText("Email"), "budi@example.com");
    await userEvent.type(screen.getByLabelText("Kata sandi"), "rahasia123");
    await press("Masuk");
    await waitFor(() => {
      expect(app.getPathname()).toBe("/checkout");
    });
    expect(useCartStore.getState().token).toBeNull();

    // The default address is chosen; the courier is the buyer's choice.
    expect(await screen.findByRole("radio", { name: /^Rumah/ })).toBeChecked();
    expect(screen.getByRole("button", { name: PLACE })).toBeDisabled();
    await choose(/^JNE Reguler/);
    expect(await screen.findByLabelText(/^Total, Rp\s?196.000$/)).toBeTruthy();

    acceptOrder();
    await press(PLACE);
    await waitFor(() => {
      expect(app.getPathname()).toBe(`/pesanan/${ORDER_ID}/bayar`);
    });
    expect(sent(fakeApi.requests("POST", CHECKOUT)[0])).toEqual({
      address_id: address().id,
      courier: "jne",
      service: "REG",
    });

    await waitFor(() => {
      expect(webView().source.uri).toBe(SNAP_URL);
    });
    expect(
      webView().onShouldStartLoadWithRequest({
        url: "https://3ds.bank.example/",
        isTopFrame: true,
      }),
    ).toBe(true);

    // Midtrans says "settlement" in the URL; the API does not say so yet.
    await act(() => {
      expect(
        webView().onShouldStartLoadWithRequest({
          url: FINISH,
          isTopFrame: true,
        }),
      ).toBe(false);
    });
    await waitFor(() => {
      expect(app.getPathname()).toBe(`/pesanan/${ORDER_ID}/pembayaran`);
    });
    expect(await screen.findByText("Menunggu pembayaran.")).toBeOnTheScreen();

    server.order = order({
      status: "paid",
      paid_at: "2026-10-30T01:00:00Z",
    });
    expect(
      await screen.findByText("Pembayaran diterima. Terima kasih!"),
    ).toBeOnTheScreen();
  });
});

describe("a bad connection while ordering", () => {
  it("repeats with the same key, and the buyer can ask again without ordering twice", async () => {
    const app = await openCheckout();
    for (let i = 0; i < 3; i += 1) {
      fakeApi.once("POST", CHECKOUT, networkDown);
    }
    await waitFor(() => {
      expect(screen.getByRole("button", { name: PLACE })).toBeEnabled();
    });
    await press(PLACE);

    expect(
      await screen.findByText("Pesanan Anda belum terkonfirmasi"),
    ).toBeOnTheScreen();
    // The order did go through: the server's cart is empty now.
    server.cart = cartOf();
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["cart"] });
    });
    expect(
      screen.getByText("Pesanan Anda belum terkonfirmasi"),
    ).toBeOnTheScreen();

    // While it asks, neither button can start something else.
    const answer = deferred();
    fakeApi.once("POST", CHECKOUT, answer.handler);
    await press("Periksa lagi");
    expect(
      await screen.findByRole("button", { name: "Memeriksa…" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Lihat pesanan saya" }),
    ).toBeDisabled();
    await act(async () => {
      answer.resolve(json({ data: server.order }));
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(app.getPathname()).toBe(`/pesanan/${ORDER_ID}/bayar`);
    });
    const requests = fakeApi.requests("POST", CHECKOUT);
    expect(requests).toHaveLength(4);
    expect(new Set(requests.map(keyOf)).size).toBe(1);
  });

  it("a buyer who would rather look than ask goes to the history", async () => {
    const app = await openCheckout();
    for (let i = 0; i < 3; i += 1) {
      fakeApi.once("POST", CHECKOUT, networkDown);
    }
    await waitFor(() => {
      expect(screen.getByRole("button", { name: PLACE })).toBeEnabled();
    });
    await press(PLACE);
    await press("Lihat pesanan saya");
    await waitFor(() => {
      expect(app.getPathname()).toBe("/pesanan");
    });
  });

  it("another courier after a refusal is another attempt with another key", async () => {
    await openCheckout();
    fakeApi.once("POST", CHECKOUT, () => apiError(409, "EMAIL_UNVERIFIED"));
    fakeApi.once("POST", CHECKOUT, () => apiError(409, "CART_CHANGED"));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: PLACE })).toBeEnabled();
    });
    await press(PLACE);
    expect(
      await screen.findByText(/Verifikasi email Anda dulu/),
    ).toBeOnTheScreen();
    await choose(/^J&T/);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: PLACE })).toBeEnabled();
    });
    await press(PLACE);
    await screen.findByText(/Keranjang Anda berubah/);
    const keys = fakeApi.requests("POST", CHECKOUT).map(keyOf);
    expect(new Set(keys).size).toBe(2);
  });

  it("offline the button says so instead of waiting", async () => {
    await openCheckout();
    await act(() => {
      onlineManager.setOnline(false);
    });
    expect(screen.getByRole("button", { name: PLACE })).toBeDisabled();
    expect(
      screen.getAllByText("Tidak ada koneksi internet.").length,
    ).toBeGreaterThan(0);
  });
});

describe("what checkout refuses", () => {
  it("names the lines and leads to the cart", async () => {
    const app = await openCheckout();
    fakeApi.once("POST", CHECKOUT, () =>
      json(
        {
          error: {
            code: "CHECKOUT_PROBLEMS",
            message: "x",
            details: {
              lines: [
                {
                  variant_id: cartLine().variant_id,
                  sku: "KAOS-M",
                  problem: "insufficient_stock",
                  quantity: 2,
                  available: 1,
                  unit_price: cartLine().unit_price,
                  price_when_added: cartLine().unit_price,
                },
              ],
            },
          },
        },
        409,
      ),
    );
    await waitFor(() => {
      expect(screen.getByRole("button", { name: PLACE })).toBeEnabled();
    });
    await press(PLACE);
    expect(
      await screen.findByText(
        "Kaos Polos (M): stok tersisa 1, Anda memesan 2.",
      ),
    ).toBeOnTheScreen();
    await press("Perbaiki di keranjang");
    await waitFor(() => {
      expect(app.getPathname()).toBe("/keranjang");
    });
  });

  it("says so in the summary already, for every kind of problem", async () => {
    const problem = {
      sku: "SKU-X",
      quantity: 2,
      unit_price: { amount: 89_000, currency: "IDR" },
      price_when_added: { amount: 80_000, currency: "IDR" },
    };
    fakeApi.once("POST", "/v1/checkout/preview", () =>
      json(
        {
          error: {
            code: "CHECKOUT_PROBLEMS",
            message: "x",
            details: {
              lines: [
                {
                  ...problem,
                  variant_id: "a",
                  problem: "unavailable",
                  available: 0,
                },
                {
                  ...problem,
                  variant_id: "b",
                  problem: "insufficient_stock",
                  available: 0,
                },
                {
                  ...problem,
                  variant_id: "c",
                  problem: "price_changed",
                  available: 5,
                },
              ],
            },
          },
        },
        409,
      ),
    );
    await signIn();
    await renderApp("/checkout");
    expect(
      await screen.findByText("SKU-X: sudah tidak dijual."),
    ).toBeOnTheScreen();
    expect(screen.getByText("SKU-X: stoknya habis.")).toBeOnTheScreen();
    expect(
      screen.getByText(/harganya berubah dari Rp\s?80.000 menjadi Rp\s?89.000/),
    ).toBeOnTheScreen();
  });

  it("a total that could not be computed can be asked for again", async () => {
    fakeApi.once("POST", "/v1/checkout/preview", () =>
      apiError(500, "INTERNAL_ERROR"),
    );
    await signIn();
    await renderApp("/checkout");
    await press("Coba lagi");
    expect(await screen.findByLabelText(/^Total, /)).toBeTruthy();
  });

  it("an empty cart leads back to the shop, a cart that failed can be retried", async () => {
    server.cart = cartOf();
    fakeApi.once("GET", "/v1/cart", () => apiError(500, "INTERNAL_ERROR"));
    await signIn();
    const app = await renderApp("/checkout");
    await press("Coba lagi");
    await press("Lihat produk");
    await waitFor(() => {
      expect(app.getPathname()).toBe("/");
    });
  });

  it("five unpaid orders lead to the history", async () => {
    const app = await openCheckout();
    fakeApi.once("POST", CHECKOUT, () =>
      apiError(409, "TOO_MANY_PENDING_ORDERS"),
    );
    await waitFor(() => {
      expect(screen.getByRole("button", { name: PLACE })).toBeEnabled();
    });
    await press(PLACE);
    await press("Lihat pesanan yang belum dibayar");
    await waitFor(() => {
      expect(app.getPathname()).toBe("/pesanan");
    });
  });
});

describe("the voucher", () => {
  it("is used only after the API accepted it", async () => {
    await openCheckout();
    fakeApi.once("POST", "/v1/checkout/preview", () =>
      json(
        {
          error: {
            code: "VOUCHER_NOT_APPLICABLE",
            message: "x",
            details: { reason: "expired" },
          },
        },
        409,
      ),
    );
    await userEvent.type(await screen.findByLabelText("Kode voucher"), "lama1");
    await press("Pakai voucher");
    expect(
      await screen.findByText("Voucher ini sudah tidak berlaku."),
    ).toBeOnTheScreen();

    await userEvent.clear(screen.getByLabelText("Kode voucher"));
    await userEvent.type(screen.getByLabelText("Kode voucher"), "hemat10");
    await press("Pakai voucher");
    expect(
      await screen.findByText(/Voucher HEMAT10 dipakai/),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Total, Rp\s?186.000$/)).toBeTruthy();

    await press("Hapus voucher");
    expect(await screen.findByLabelText("Kode voucher")).toBeOnTheScreen();
  });

  it("one that stopped applying can be taken off", async () => {
    await openCheckout();
    await userEvent.type(
      await screen.findByLabelText("Kode voucher"),
      "hemat10",
    );
    await press("Pakai voucher");
    await screen.findByText(/Voucher HEMAT10 dipakai/);
    fakeApi.once("POST", "/v1/checkout/preview", () =>
      json(
        {
          error: {
            code: "VOUCHER_NOT_APPLICABLE",
            message: "x",
            details: { reason: "exhausted" },
          },
        },
        409,
      ),
    );
    await choose(/^J&T/);
    expect(
      await screen.findByText("Kuota voucher ini sudah habis."),
    ).toBeOnTheScreen();
    await press("Hapus voucher");
    expect(await screen.findByLabelText("Kode voucher")).toBeOnTheScreen();
  });
});

describe("the address", () => {
  it("a buyer without one fills in the form, and it is chosen", async () => {
    server.addresses = [];
    await signIn();
    await renderApp("/checkout");
    await userEvent.type(await screen.findByLabelText("Nama penerima"), "Budi");
    await userEvent.type(
      screen.getByLabelText("Nomor telepon"),
      "0812-3456-7890",
    );
    await userEvent.type(screen.getByLabelText("Alamat lengkap"), "Jl. A 1");
    await userEvent.type(
      screen.getByLabelText("Kota atau kabupaten"),
      "Bandung",
    );
    await userEvent.type(screen.getByLabelText("Provinsi"), "Jawa Barat");
    await userEvent.type(screen.getByLabelText("Kode pos"), "00111");
    await press("Simpan alamat");
    expect(await screen.findByText(/tidak diawali 0/)).toBeOnTheScreen();

    fakeApi.once("POST", "/v1/me/addresses", () => {
      server.addresses = [address()];
      return json({ data: address() }, 201);
    });
    await userEvent.clear(screen.getByLabelText("Kode pos"));
    await userEvent.type(screen.getByLabelText("Kode pos"), "40111");
    await press("Simpan alamat");
    expect(await screen.findByRole("radio", { name: /^Rumah/ })).toBeChecked();
    expect(sent(fakeApi.requests("POST", "/v1/me/addresses")[0])).toMatchObject(
      { phone: "081234567890", is_default: true },
    );
  });

  it("can be added next to the others, or not", async () => {
    await openCheckout();
    await press("Tambah alamat baru");
    fakeApi.once("POST", "/v1/me/addresses", () =>
      apiError(409, "ADDRESS_LIMIT_REACHED"),
    );
    for (const [label, text] of [
      ["Nama alamat", "Kantor"],
      ["Nama penerima", "Budi"],
      ["Nomor telepon", "081234567890"],
      ["Alamat lengkap", "Jl. B 2"],
      ["Kota atau kabupaten", "Bogor"],
      ["Provinsi", "Jawa Barat"],
      ["Kode pos", "16111"],
    ] as const) {
      await userEvent.type(screen.getByLabelText(label), text);
    }
    await press("Simpan alamat");
    expect(
      await screen.findByText(/sudah menyimpan 20 alamat/),
    ).toBeOnTheScreen();
    await press("Batal");
    expect(
      await screen.findByRole("radio", { name: /^Rumah/ }),
    ).toBeOnTheScreen();
  });

  it("a postal code no courier serves has no 'Coba lagi'", async () => {
    fakeApi.once("GET", "/v1/checkout/shipping-quotes", () =>
      apiError(422, "SHIPPING_UNAVAILABLE"),
    );
    await signIn();
    await renderApp("/checkout");
    expect(
      await screen.findByText(/Tidak ada kurir yang melayani/),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Coba lagi" })).toBeNull();
  });

  it("a rates service that did not answer has one", async () => {
    fakeApi.once("GET", "/v1/checkout/shipping-quotes", () =>
      apiError(503, "UPSTREAM_UNAVAILABLE"),
    );
    fakeApi.once("GET", "/v1/checkout/shipping-quotes", () =>
      apiError(503, "UPSTREAM_UNAVAILABLE"),
    );
    await signIn();
    await renderApp("/checkout");
    await press("Coba lagi");
    expect(
      await screen.findByRole("radio", { name: /^JNE/ }),
    ).toBeOnTheScreen();
  });
});

describe("confirming with a finger", () => {
  it("no finger, no order", async () => {
    hasHardwareAsync.mockResolvedValue(true);
    isEnrolledAsync.mockResolvedValue(true);
    authenticateAsync.mockResolvedValue({ success: false });
    useConfirmSettings.setState({ enabled: true });
    await openCheckout();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: PLACE })).toBeEnabled();
    });
    await press(PLACE);
    expect(await screen.findByText("Pembayaran dibatalkan.")).toBeOnTheScreen();
    expect(fakeApi.requests("POST", CHECKOUT)).toHaveLength(0);
  });
});

describe("Midtrans' page", () => {
  const openPay = async () => {
    await signIn();
    const app = await renderApp(`/pesanan/${ORDER_ID}/bayar`);
    return app;
  };

  it("gets every address to decide on, and hands a wallet's to the wallet", async () => {
    await openPay();
    await waitFor(() => {
      expect(webView().originWhitelist).toEqual(["*"]);
    });
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue();
    const ask = (url: string, isTopFrame = true) =>
      webView().onShouldStartLoadWithRequest({ url, isTopFrame });

    expect(ask("gojek://pay")).toBe(false);
    expect(open).toHaveBeenLastCalledWith("gojek://pay");
    expect(ask("javascript:alert(1)")).toBe(false);
    expect(open).toHaveBeenCalledTimes(1);

    open.mockRejectedValueOnce(new Error("not installed"));
    await act(async () => {
      ask("dana://pay");
      await Promise.resolve();
    });
    expect(
      await screen.findByText("Aplikasi pembayaran ini belum terpasang di HP."),
    ).toBeOnTheScreen();

    open.mockRejectedValueOnce(new Error("not installed"));
    ask(
      "intent://x#Intent;scheme=gojek;S.browser_fallback_url=https%3A%2F%2Fg.example;end",
    );
    await waitFor(() => {
      expect(open).toHaveBeenLastCalledWith("https://g.example");
    });
  });

  it("a frame inside the page does not end the payment; the page arriving does", async () => {
    const app = await openPay();
    await waitFor(() => {
      expect(webView().source.uri).toBe(SNAP_URL);
    });
    await act(() => {
      void webView().onShouldStartLoadWithRequest({
        url: FINISH,
        isTopFrame: false,
      });
    });
    expect(app.getPathname()).toBe(`/pesanan/${ORDER_ID}/bayar`);
    await act(() => {
      webView().onNavigationStateChange({ url: FINISH });
    });
    await waitFor(() => {
      expect(app.getPathname()).toBe(`/pesanan/${ORDER_ID}/pembayaran`);
    });
  });

  it("is not opened for an address that is not Midtrans'", async () => {
    fakeApi.once("POST", PAY, () =>
      json({ data: payment({ redirect_url: "https://evil.example/" }) }, 201),
    );
    await openPay();
    expect(
      await screen.findByText(/Halaman pembayaran yang diterima tidak valid/),
    ).toBeOnTheScreen();
    await press("Coba lagi");
    await waitFor(() => {
      expect(webView().source.uri).toBe(SNAP_URL);
    });
  });

  it("can be loaded again after a failure", async () => {
    await openPay();
    await waitFor(() => {
      expect(webView().source.uri).toBe(SNAP_URL);
    });
    await act(() => {
      webView().onError();
    });
    await press("Muat ulang");
    expect(webView().source.uri).toBe(SNAP_URL);
  });

  it("the test gateway has none: the payment screen says how to pay", async () => {
    fakeApi.once("POST", PAY, () =>
      json({ data: payment({ provider: "fake" }) }, 201),
    );
    const app = await openPay();
    expect(
      await screen.findByText(/make fake-pay order=GS-20261030-7KQ2M9/),
    ).toBeOnTheScreen();
    expect(app.getPathname()).toBe(`/pesanan/${ORDER_ID}/pembayaran`);
  });
});
