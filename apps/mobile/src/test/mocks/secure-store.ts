// expo-secure-store for the tests: a Map instead of the Keychain or the
// Keystore. Each function is a jest.fn, so a test can make the phone
// refuse (mockRejectedValueOnce) or read which options were used.
import { jest } from "@jest/globals";

import { onReset } from "./registry";

export const WHEN_UNLOCKED_THIS_DEVICE_ONLY = 6;

const values = new Map<string, string>();

const get = (key: string) => Promise.resolve(values.get(key) ?? null);
const set = (key: string, value: string) => {
  values.set(key, value);
  return Promise.resolve();
};
const remove = (key: string) => {
  values.delete(key);
  return Promise.resolve();
};

export const getItemAsync =
  jest.fn<(key: string, options?: unknown) => Promise<string | null>>(get);
export const setItemAsync =
  jest.fn<(key: string, value: string, options?: unknown) => Promise<void>>(
    set,
  );
export const deleteItemAsync =
  jest.fn<(key: string, options?: unknown) => Promise<void>>(remove);

onReset(() => {
  values.clear();
  getItemAsync.mockReset().mockImplementation(get);
  setItemAsync.mockReset().mockImplementation(set);
  deleteItemAsync.mockReset().mockImplementation(remove);
});
