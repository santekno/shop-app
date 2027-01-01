// Which guest cart is ours. A Zustand store saved to AsyncStorage, and it
// holds one thing: the token. The cart itself (lines, prices, stock) is
// the API's, cached by TanStack Query. A second copy here would show
// yesterday's price, and two copies always end up disagreeing.
//
// The token is the key to an anonymous cart: no name, no address, no
// payment. That is why AsyncStorage is good enough for it, as localStorage
// is on the website, while the session's refresh token is not stored here
// (src/features/auth/token-store.ts).
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface CartState {
  /** The X-Cart-Token of the guest cart, or null before the first add. */
  token: string | null;
  setToken: (token: string) => void;
  clearToken: () => void;
}

export const CART_STORAGE_KEY = "goshop.cart.v1";

const readToken = (persisted: unknown): string | null =>
  typeof persisted === "object" &&
  persisted !== null &&
  "token" in persisted &&
  typeof persisted.token === "string" &&
  persisted.token !== ""
    ? persisted.token
    : null;

let markReady: () => void = () => undefined;
const ready = new Promise<void>((resolve) => {
  markReady = resolve;
});

/**
 * Resolves once AsyncStorage has been read, or has failed to be. The
 * website does not need this: localStorage answers at once. Here an add in
 * the first moments of a launch would find no token, be sent without one,
 * and start a second guest cart while the first is still on disk.
 */
export const cartTokenReady = (): Promise<void> => ready;

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      token: null,
      setToken: (token) => {
        set({ token });
      },
      clearToken: () => {
        set({ token: null });
      },
    }),
    {
      name: CART_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ token }) => ({ token }),
      // Whatever is on disk is checked, not cast. A token set while the
      // read was still running is newer and stays.
      merge: (persisted, current) => ({
        ...current,
        token: current.token ?? readToken(persisted),
      }),
      // Runs after a failed read too: the buyer starts a new cart then,
      // rather than waiting for a token that never comes.
      onRehydrateStorage: () => () => {
        markReady();
      },
    },
  ),
);
