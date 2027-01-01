import { describe, expect, it } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

import {
  INSTALLED_KEY,
  REFRESH_TOKEN_KEY,
  secureTokenStore,
} from "./token-store";
import { deleteItemAsync, getItemAsync } from "@/test/mocks/secure-store";

const installed = () => AsyncStorage.setItem(INSTALLED_KEY, "1");

describe("secureTokenStore", () => {
  it("reads back what it wrote, kept on this device and never in AsyncStorage", async () => {
    await installed();
    await secureTokenStore.write("r1");

    await expect(secureTokenStore.read()).resolves.toBe("r1");
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      REFRESH_TOKEN_KEY,
      "r1",
      { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY },
    );
    const keys = await AsyncStorage.getAllKeys();
    const values = await Promise.all(keys.map((k) => AsyncStorage.getItem(k)));
    expect(values).not.toContain("r1");
  });

  it("forgets it", async () => {
    await installed();
    await secureTokenStore.write("r1");
    await secureTokenStore.clear();
    await expect(secureTokenStore.read()).resolves.toBeNull();
  });

  it("a fresh installation drops a token left in the Keychain by the last one", async () => {
    await secureTokenStore.write("from-before-the-uninstall");

    await expect(secureTokenStore.read()).resolves.toBeNull();
    // Once: the next launch keeps its own session.
    await secureTokenStore.write("mine");
    await expect(secureTokenStore.read()).resolves.toBe("mine");
  });

  it("an unreadable value is no session, not a crash", async () => {
    await installed();
    getItemAsync.mockRejectedValueOnce(new Error("could not decrypt"));
    await expect(secureTokenStore.read()).resolves.toBeNull();
  });

  it("clear never rejects", async () => {
    deleteItemAsync.mockRejectedValueOnce(new Error("keystore"));
    await expect(secureTokenStore.clear()).resolves.toBeUndefined();
  });
});
