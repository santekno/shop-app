import { describe, expect, it } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { CART_STORAGE_KEY, cartTokenReady, useCartStore } from "./cart-store";

const rehydrateFrom = async (token: unknown) => {
  useCartStore.setState({ token: null });
  await AsyncStorage.setItem(
    CART_STORAGE_KEY,
    JSON.stringify({ state: { token }, version: 1 }),
  );
  await useCartStore.persist.rehydrate();
  return useCartStore.getState().token;
};

describe("the cart store", () => {
  it("saves the token and nothing else", async () => {
    useCartStore.getState().setToken("tok");
    await cartTokenReady();
    const saved = JSON.parse(
      (await AsyncStorage.getItem(CART_STORAGE_KEY)) ?? "{}",
    ) as { state: unknown };
    expect(saved.state).toEqual({ token: "tok" });
  });

  it("reads it back, and takes nothing that is not a token", async () => {
    await expect(rehydrateFrom("tok")).resolves.toBe("tok");
    await expect(rehydrateFrom("")).resolves.toBeNull();
    await expect(rehydrateFrom(7)).resolves.toBeNull();
  });

  it("a token set while the disk was being read wins", async () => {
    await AsyncStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({ state: { token: "old" }, version: 1 }),
    );
    const reading = useCartStore.persist.rehydrate();
    useCartStore.setState({ token: "new" });
    await reading;
    expect(useCartStore.getState().token).toBe("new");
  });
});
