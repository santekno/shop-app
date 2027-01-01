// "Konfirmasi dengan sidik jari atau wajah sebelum bayar": one switch, kept
// on the phone. A setting, not a secret, so AsyncStorage will do.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface ConfirmSettings {
  /** Ask before every payment. Off until the buyer turns it on. */
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
}

export const CONFIRM_STORAGE_KEY = "goshop.confirm-payment.v1";

export const useConfirmSettings = create<ConfirmSettings>()(
  persist(
    (set) => ({
      enabled: false,
      setEnabled: (enabled) => {
        set({ enabled });
      },
    }),
    {
      name: CONFIRM_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ enabled }) => ({ enabled }),
      merge: (persisted, current) => ({
        ...current,
        enabled:
          (persisted as { enabled?: unknown } | undefined)?.enabled === true,
      }),
    },
  ),
);
