// The cart's hooks against the fake network: whose cart is changed, which
// token is sent, and what the cache shows in between.
import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { act, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";

import { authApi } from "@/features/auth/session";
import { queryKeys } from "@/lib/query-keys";
import {
  apiError,
  deferred,
  fakeApi,
  json,
  networkDown,
} from "@/test/fake-api";
import type { FakeRequest } from "@/test/fake-api";
import { createTestQueryClient, renderHookWithProviders } from "@/test/render";
import { buyer, signIn, signOut } from "@/test/session";
import { cartLine, cartOf, VARIANT_ID } from "@/test/shop-fixtures";
import { useCartStore } from "./cart-store";
import { useAddToCart } from "./hooks/useAddToCart";
import { useCart, useCartCount } from "./hooks/useCart";
import { useChangeCartLine } from "./hooks/useChangeCartLine";
import { mergeGuestCart } from "./merge-guest-cart";

const ITEMS = "/v1/cart/items";
const LINE = `${ITEMS}/${VARIANT_ID}`;
const header = (request: FakeRequest | undefined, name: string) =>
  new Headers(request?.init.headers).get(name);
const quantityOf = (request: FakeRequest) =>
  (JSON.parse(request.init.body as string) as { quantity: number }).quantity;

const one = {
  item: { variant_id: VARIANT_ID, quantity: 1 },
  unitPrice: { amount: 89_000, currency: "IDR" as const },
};

let client: QueryClient;
beforeEach(() => {
  client = createTestQueryClient();
  useCartStore.setState({ token: null });
});
afterEach(async () => {
  await signOut();
});

const useEverything = () => ({
  cart: useCart(),
  count: useCartCount(),
  add: useAddToCart(),
  line: useChangeCartLine(),
});
const render = () => renderHookWithProviders(useEverything, client);

describe("a guest", () => {
  beforeEach(async () => {
    // A known guest: the start-up restore is over.
    await signOut();
  });

  it("has an empty cart without asking the API", async () => {
    const { result } = await render();
    await waitFor(() => {
      expect(result.current.cart.data?.lines).toEqual([]);
    });
    expect(fakeApi.requests()).toHaveLength(0);
  });

  it("the first add creates the cart: the count moves at once, the token is kept", async () => {
    const answer = deferred();
    fakeApi.once("POST", ITEMS, answer.handler);
    fakeApi.on("GET", "/v1/cart", () => json({ data: cartOf(cartLine()) }));
    const { result } = await render();

    await act(() => {
      result.current.add.mutate(one);
    });
    await waitFor(() => {
      expect(result.current.count).toBe(1);
    });
    await act(async () => {
      answer.resolve(
        json({ data: cartOf(cartLine()), cart_token: "tok" }, 201),
      );
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(useCartStore.getState().token).toBe("tok");
    });
    await waitFor(() => {
      expect(result.current.cart.data?.lines).toHaveLength(1);
    });
    expect(
      header(fakeApi.requests("POST", ITEMS)[0], "X-Cart-Token"),
    ).toBeNull();
  });

  it("two quick first adds make one cart: the second waits and sends its token", async () => {
    fakeApi.once("POST", ITEMS, () =>
      json({ data: cartOf(cartLine()), cart_token: "tok" }, 201),
    );
    fakeApi.once("POST", ITEMS, () =>
      json({ data: cartOf(cartLine({ quantity: 2 })) }),
    );
    fakeApi.on("GET", "/v1/cart", () =>
      json({ data: cartOf(cartLine({ quantity: 2 })) }),
    );
    const { result } = await render();
    await act(() => {
      result.current.add.mutate(one);
      result.current.add.mutate(one);
    });
    await waitFor(() => {
      expect(fakeApi.requests("POST", ITEMS)).toHaveLength(2);
    });
    expect(
      fakeApi.requests("POST", ITEMS).map((r) => header(r, "X-Cart-Token")),
    ).toEqual([null, "tok"]);
    await waitFor(() => {
      expect(result.current.count).toBe(2);
    });
  });

  it("a refused add puts the count back", async () => {
    fakeApi.once("POST", ITEMS, () => apiError(409, "INSUFFICIENT_STOCK"));
    const { result } = await render();
    await act(() => {
      result.current.add.mutate(one);
    });
    await waitFor(() => {
      expect(result.current.add.isError).toBe(true);
    });
    expect(result.current.count).toBe(0);
  });

  it("forgets a cart the API no longer knows, on a read and on an add", async () => {
    useCartStore.setState({ token: "old" });
    fakeApi.once("GET", "/v1/cart", () => apiError(404, "CART_NOT_FOUND"));
    const { result } = await render();
    await waitFor(() => {
      expect(useCartStore.getState().token).toBeNull();
    });

    fakeApi.on("GET", "/v1/cart", () => json({ data: cartOf() }));
    await act(() => {
      useCartStore.setState({ token: "old-2" });
    });
    fakeApi.once("POST", ITEMS, () => apiError(404, "CART_NOT_FOUND"));
    await act(() => {
      result.current.add.mutate(one);
    });
    await waitFor(() => {
      expect(useCartStore.getState().token).toBeNull();
    });
  });
});

describe("changing a line", () => {
  const server = { quantity: 1 };
  const open = async () => {
    useCartStore.setState({ token: "tok" });
    // The server's cart: it follows the changes it accepts.
    fakeApi.on("GET", "/v1/cart", () =>
      json({ data: cartOf(cartLine({ quantity: server.quantity })) }),
    );
    const view = await render();
    await waitFor(() => {
      expect(view.result.current.count).toBe(1);
    });
    return view.result;
  };
  beforeEach(async () => {
    server.quantity = 1;
    await signOut();
  });

  it("three quick presses count 2, 3, 4 and are sent in that order", async () => {
    const result = await open();
    const answers = [deferred(), deferred(), deferred()];
    for (const { handler } of answers) fakeApi.once("PATCH", LINE, handler);
    await act(() => {
      result.current.line.step(VARIANT_ID, 1);
      result.current.line.step(VARIANT_ID, 1);
      result.current.line.step(VARIANT_ID, 1);
    });
    expect(client.getQueryData(queryKeys.cart.guest("tok"))).toMatchObject({
      item_count: 4,
    });
    for (const [index, answer] of answers.entries()) {
      await waitFor(() => {
        expect(fakeApi.requests("PATCH", LINE)).toHaveLength(index + 1);
      });
      // The count never steps back while the answers come in.
      expect(result.current.count).toBe(4);
      server.quantity = index + 2;
      await act(async () => {
        answer.resolve(
          json({ data: cartOf(cartLine({ quantity: server.quantity })) }),
        );
        await Promise.resolve();
      });
    }
    await waitFor(() => {
      expect(result.current.line.isPending).toBe(false);
    });
    expect(result.current.count).toBe(4);
    expect(fakeApi.requests("PATCH", LINE).map(quantityOf)).toEqual([2, 3, 4]);
    expect(header(fakeApi.requests("PATCH", LINE)[0], "X-Cart-Token")).toBe(
      "tok",
    );
  });

  it("a refused quantity goes back", async () => {
    const result = await open();
    fakeApi.once("PATCH", LINE, () => apiError(409, "INSUFFICIENT_STOCK"));
    await act(() => {
      result.current.line.setQuantity(VARIANT_ID, 9);
    });
    await waitFor(() => {
      expect(result.current.line.error).not.toBeNull();
    });
    expect(result.current.count).toBe(1);
  });

  it("never goes below 1 or above 99, and ignores a line that is not there", async () => {
    const result = await open();
    await act(() => {
      result.current.line.step(VARIANT_ID, -1);
      result.current.line.setQuantity(VARIANT_ID, 100);
      result.current.line.remove("another");
    });
    expect(fakeApi.requests("PATCH", LINE)).toHaveLength(0);
  });

  it("a removal keeps the line until the API confirms it", async () => {
    const result = await open();
    const answer = deferred();
    fakeApi.once("DELETE", LINE, answer.handler);
    await act(() => {
      result.current.line.remove(VARIANT_ID);
    });
    await waitFor(() => {
      expect(result.current.line.removing).toBe(true);
    });
    expect(result.current.count).toBe(1);
    fakeApi.once("GET", "/v1/cart", () => json({ data: cartOf() }));
    await act(async () => {
      answer.resolve(json({ data: cartOf() }));
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(result.current.count).toBe(0);
    });
  });
});

describe("a logged-in buyer", () => {
  it("adds to their own cart with their token, not the guest's", async () => {
    await signIn();
    useCartStore.setState({ token: "guest" });
    fakeApi.on("GET", "/v1/cart", () => json({ data: cartOf(cartLine()) }));
    fakeApi.once("POST", ITEMS, () => json({ data: cartOf(cartLine()) }));
    const { result } = await render();
    await act(() => {
      result.current.add.mutate(one);
    });
    await waitFor(() => {
      expect(result.current.add.isSuccess).toBe(true);
    });
    const [request] = fakeApi.requests("POST", ITEMS);
    expect(header(request, "Authorization")).toBe("Bearer access-1");
    expect(header(request, "X-Cart-Token")).toBeNull();
  });

  it("nothing is written into a cart whose owner has logged out meanwhile", async () => {
    await signIn();
    const key = queryKeys.cart.user(buyer.id);
    fakeApi.on("GET", "/v1/cart", () => json({ data: cartOf(cartLine()) }));
    const answer = deferred();
    fakeApi.once("POST", ITEMS, answer.handler);
    const { result } = await render();
    await waitFor(() => {
      expect(result.current.count).toBe(1);
    });
    await act(() => {
      result.current.add.mutate(one);
    });
    await waitFor(() => {
      expect(fakeApi.requests("POST", ITEMS)).toHaveLength(1);
    });
    await act(async () => {
      answer.resolve(json({ data: cartOf(cartLine({ quantity: 2 })) }));
      // The session ends before the answer is handled.
      await signOut();
      client.removeQueries({ queryKey: key });
    });
    expect(client.getQueryData(key)).toBeUndefined();
  });
});

describe("mergeGuestCart", () => {
  const merge = () => mergeGuestCart(authApi, client, buyer.id);

  it("does nothing without a guest cart", async () => {
    await merge();
    expect(fakeApi.requests()).toHaveLength(0);
  });

  it("puts the merged cart in the cache and forgets the guest's token", async () => {
    useCartStore.setState({ token: "tok" });
    fakeApi.once("POST", "/v1/cart/merge", () =>
      json({ data: cartOf(cartLine({ quantity: 3 })) }),
    );
    await merge();
    expect(
      header(fakeApi.requests("POST", "/v1/cart/merge")[0], "X-Cart-Token"),
    ).toBe("tok");
    expect(client.getQueryData(queryKeys.cart.user(buyer.id))).toMatchObject({
      item_count: 3,
    });
    expect(useCartStore.getState().token).toBeNull();
  });

  it("forgets a cart that is already gone", async () => {
    useCartStore.setState({ token: "tok" });
    fakeApi.once("POST", "/v1/cart/merge", () =>
      apiError(404, "CART_NOT_FOUND"),
    );
    await merge();
    expect(useCartStore.getState().token).toBeNull();
  });

  it("keeps the token when the API could not be asked, and does not throw", async () => {
    useCartStore.setState({ token: "tok" });
    fakeApi.once("POST", "/v1/cart/merge", networkDown);
    await expect(merge()).resolves.toBeUndefined();
    expect(useCartStore.getState().token).toBe("tok");
  });
});
