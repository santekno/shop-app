import { afterEach, describe, expect, it } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { onlineManager } from "@tanstack/react-query";
import { waitFor } from "@testing-library/react-native";

import { session } from "@/features/auth/session";
import { INSTALLED_KEY, REFRESH_TOKEN_KEY } from "@/features/auth/token-store";
import { useRecentStore } from "@/features/recent/store";
import { fakeApi, json, networkDown } from "@/test/fake-api";
import { setItemAsync } from "@/test/mocks/secure-store";
import { buyer, signIn, signOut, tokenPair } from "@/test/session";
import { queryClient } from "./query-client";
import { queryKeys } from "./query-keys";
import { startSession } from "./session-wiring";

afterEach(async () => {
  await signOut();
  queryClient.clear();
  onlineManager.setOnline(true);
});

describe("when the session ends", () => {
  it("everything of the buyer leaves the phone; the catalog stays", async () => {
    await signIn();
    const mine = [
      queryKeys.wishlist.ids(),
      queryKeys.cart.user(buyer.id),
      queryKeys.account.addresses(buyer.id),
      queryKeys.account.orderList(buyer.id),
      queryKeys.account.payment(buyer.id, "o1"),
    ];
    for (const key of mine) queryClient.setQueryData(key, {});
    queryClient.setQueryData(queryKeys.categories, []);
    useRecentStore.setState({
      items: [{ slug: "kaos", name: "Kaos", photo: null, price: 1 } as never],
    });

    await signOut();

    for (const key of mine) {
      expect(queryClient.getQueryData(key)).toBeUndefined();
    }
    expect(queryClient.getQueryData(queryKeys.categories)).toEqual([]);
    expect(useRecentStore.getState().items).toEqual([]);
  });
});

describe("startSession", () => {
  it("tries again when the network comes back", async () => {
    await AsyncStorage.setItem(INSTALLED_KEY, "1");
    await setItemAsync(REFRESH_TOKEN_KEY, "refresh-1");
    onlineManager.setOnline(false);
    fakeApi.once("POST", "/v1/auth/refresh", networkDown);

    const stop = startSession();
    await waitFor(() => {
      expect(session.getState()).toMatchObject({ unconfirmed: true });
    });

    fakeApi.once("POST", "/v1/auth/refresh", () =>
      json({ data: tokenPair(2) }),
    );
    onlineManager.setOnline(true);
    await waitFor(() => {
      expect(session.getState().status).toBe("authenticated");
    });
    // Nothing unconfirmed any more: another change asks nobody.
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
    stop();
    expect(fakeApi.requests("POST", "/v1/auth/refresh")).toHaveLength(2);
  });
});
