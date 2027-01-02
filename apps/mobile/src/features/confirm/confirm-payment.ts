// Asking for a fingerprint or a face before paying (artikel 12).
//
// What this is: a second look, for a mis-tap or a phone in someone else's
// hand. What it is not: a security boundary. The answer is a boolean in
// this app's memory, and the API never hears of it. Whoever holds the
// access token can call the API without this app. Protecting the account is
// the token's job.
import {
  authenticateAsync,
  hasHardwareAsync,
  isEnrolledAsync,
} from "expo-local-authentication";

import { showNotice } from "@/lib/notice";
import { useConfirmSettings } from "./settings";

/** Whether this phone has a sensor and something enrolled on it. */
export const canUseBiometrics = async (): Promise<boolean> =>
  (await hasHardwareAsync()) && (await isEnrolledAsync());

/**
 * Shows the system's prompt. `disableDeviceFallback: false` lets the buyer
 * use the phone's PIN when the sensor will not read a wet finger.
 */
export const askBiometrics = async (reason: string): Promise<boolean> => {
  const result = await authenticateAsync({
    promptMessage: reason,
    cancelLabel: "Batal",
    disableDeviceFallback: false,
  });
  return result.success;
};

/**
 * Whether the payment may go on: yes at once when the setting is off.
 *
 * When the setting is on but the phone can no longer ask (the buyer removed
 * their fingerprints), the payment goes on, with a notice. Blocking it
 * would lock buyers out of their own order over a convenience, and a thief
 * who can remove a fingerprint already has the phone's PIN.
 */
export const confirmPayment = async (): Promise<boolean> => {
  if (!useConfirmSettings.getState().enabled) return true;
  if (!(await canUseBiometrics())) {
    showNotice("Sidik jari atau wajah tidak aktif di HP ini.");
    return true;
  }
  const confirmed = await askBiometrics("Konfirmasi pembayaran GoShop");
  if (!confirmed) showNotice("Pembayaran dibatalkan.");
  return confirmed;
};
