// expo-local-authentication for the tests: a phone with nothing enrolled,
// until a test says otherwise.
import { jest } from "@jest/globals";

import { onReset } from "./registry";

export const hasHardwareAsync = jest.fn(() => Promise.resolve(false));
export const isEnrolledAsync = jest.fn(() => Promise.resolve(false));
export const authenticateAsync = jest.fn<
  (options?: unknown) => Promise<{ success: boolean }>
>(() => Promise.resolve({ success: false }));

onReset(() => {
  hasHardwareAsync.mockReset().mockResolvedValue(false);
  isEnrolledAsync.mockReset().mockResolvedValue(false);
  authenticateAsync.mockReset().mockResolvedValue({ success: false });
});
