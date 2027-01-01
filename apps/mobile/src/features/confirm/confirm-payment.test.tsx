import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, screen, waitFor, fireEvent } from "@testing-library/react-native";

import { dismissNotice, useNotice } from "@/lib/notice";
import {
  authenticateAsync,
  hasHardwareAsync,
  isEnrolledAsync,
} from "@/test/mocks/local-authentication";
import { renderHookWithProviders, renderWithProviders } from "@/test/render";
import { confirmPayment } from "./confirm-payment";
import { ConfirmSetting } from "./ConfirmSetting";
import { CONFIRM_STORAGE_KEY, useConfirmSettings } from "./settings";

const LABEL = "Konfirmasi dengan sidik jari atau wajah sebelum bayar";

const phoneWithFinger = () => {
  hasHardwareAsync.mockResolvedValue(true);
  isEnrolledAsync.mockResolvedValue(true);
};
const answer = (success: boolean) => {
  authenticateAsync.mockResolvedValue({ success });
};

beforeEach(() => {
  useConfirmSettings.setState({ enabled: false });
});
afterEach(() => {
  dismissNotice();
});

describe("confirmPayment", () => {
  it("does not ask while the setting is off", async () => {
    await expect(confirmPayment()).resolves.toBe(true);
    expect(authenticateAsync).not.toHaveBeenCalled();
  });

  it("asks, allows the phone's PIN, and follows the answer", async () => {
    phoneWithFinger();
    useConfirmSettings.setState({ enabled: true });
    answer(true);
    await expect(confirmPayment()).resolves.toBe(true);
    expect(authenticateAsync).toHaveBeenCalledWith({
      promptMessage: "Konfirmasi pembayaran GoShop",
      cancelLabel: "Batal",
      disableDeviceFallback: false,
    });

    answer(false);
    const { result } = await renderHookWithProviders(useNotice);
    await act(async () => {
      await expect(confirmPayment()).resolves.toBe(false);
    });
    expect(result.current?.message).toBe("Pembayaran dibatalkan.");
  });

  it("does not lock the buyer out when nothing is enrolled any more", async () => {
    hasHardwareAsync.mockResolvedValue(true);
    useConfirmSettings.setState({ enabled: true });
    await expect(confirmPayment()).resolves.toBe(true);
    expect(authenticateAsync).not.toHaveBeenCalled();
  });
});

describe("ConfirmSetting", () => {
  it("is not there on a phone without a sensor", async () => {
    await renderWithProviders(<ConfirmSetting />);
    await waitFor(() => {
      expect(hasHardwareAsync).toHaveBeenCalled();
    });
    expect(screen.queryByLabelText(LABEL)).toBeNull();
  });

  it("changes only after the finger, in both directions, and is saved", async () => {
    phoneWithFinger();
    await renderWithProviders(<ConfirmSetting />);
    const toggle = await screen.findByLabelText(LABEL);

    answer(false);
    await fireEvent(toggle, "valueChange", true);
    expect(useConfirmSettings.getState().enabled).toBe(false);

    answer(true);
    await fireEvent(toggle, "valueChange", true);
    await waitFor(() => {
      expect(useConfirmSettings.getState().enabled).toBe(true);
    });
    await expect(AsyncStorage.getItem(CONFIRM_STORAGE_KEY)).resolves.toContain(
      '"enabled":true',
    );

    answer(false);
    await fireEvent(toggle, "valueChange", false);
    expect(useConfirmSettings.getState().enabled).toBe(true);
  });
});
