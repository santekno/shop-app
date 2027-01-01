import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { screen, userEvent, waitFor } from "@testing-library/react-native";

import { fakeApi, json } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";
import { buyer, signOut, tokenPair } from "@/test/session";
import * as google from "../google";
import { session } from "../session";
import { GoogleButton } from "./GoogleButton";

jest.mock("../google", () => ({
  ...jest.requireActual<typeof google>("../google"),
  isGoogleSignInAvailable: jest.fn(() => true),
  pickGoogleAccount: jest.fn(),
}));
const available = jest.mocked(google.isGoogleSignInAvailable);
const pick = jest.mocked(google.pickGoogleAccount);

beforeEach(() => {
  available.mockReturnValue(true);
});
afterEach(signOut);

const press = () =>
  userEvent.press(screen.getByRole("button", { name: "Masuk dengan Google" }));

describe("GoogleButton", () => {
  it("is not there where it cannot work", async () => {
    available.mockReturnValue(false);
    await renderWithProviders(<GoogleButton />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("logs in with the ID token Google gave", async () => {
    pick.mockResolvedValue("jwt");
    fakeApi.once("POST", "/v1/auth/google", () => json({ data: tokenPair() }));
    await renderWithProviders(<GoogleButton />);
    await press();
    await waitFor(() => {
      expect(session.getUser()).toEqual(buyer);
    });
  });

  it("a closed picker changes nothing and says nothing", async () => {
    pick.mockResolvedValue(null);
    await renderWithProviders(<GoogleButton />);
    await press();
    expect(
      await screen.findByRole("button", { name: "Masuk dengan Google" }),
    ).toBeEnabled();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fakeApi.requests()).toHaveLength(0);
  });

  it("says what went wrong", async () => {
    pick.mockRejectedValue(new Error("x"));
    await renderWithProviders(<GoogleButton />);
    await press();
    expect(
      await screen.findByText(/Login Google tidak berhasil/),
    ).toBeOnTheScreen();
  });
});
