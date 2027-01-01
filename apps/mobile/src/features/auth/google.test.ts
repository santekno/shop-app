import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { ApiError } from "@goshop/shared";

import { Platform, TurboModuleRegistry } from "react-native";

import {
  forgetGoogleAccount,
  googleErrorMessage,
  isGoogleSignInAvailable,
  pickGoogleAccount,
} from "./google";

// The configuration and the library, as each case needs them. jest.mock is
// hoisted above everything, and may only use names that start with "mock".
const mockIds: { web: string | undefined; ios: string | undefined } = {
  web: undefined,
  ios: undefined,
};
const mockGoogle = {
  configure: jest.fn(),
  hasPlayServices: jest.fn<() => Promise<boolean>>(),
  signIn: jest.fn<() => Promise<unknown>>(),
  signOut: jest.fn<() => Promise<null>>(),
};
jest.mock("@/config/env", () => ({
  apiUrl: "http://api.test",
  get googleWebClientId() {
    return mockIds.web;
  },
  get googleIosClientId() {
    return mockIds.ios;
  },
}));
jest.mock("@react-native-google-signin/google-signin", () => ({
  GoogleSignin: mockGoogle,
  isErrorWithCode: (error: unknown) =>
    typeof error === "object" && error !== null && "code" in error,
  statusCodes: {
    SIGN_IN_CANCELLED: "cancelled",
    PLAY_SERVICES_NOT_AVAILABLE: "no-play",
  },
}));

/** Whether this build contains the library's native code. */
const nativeModule = (there: boolean) => {
  jest.spyOn(TurboModuleRegistry, "get").mockReturnValue(there ? {} : null);
};

beforeEach(() => {
  mockIds.web = "web.apps.googleusercontent.com";
  mockIds.ios = "ios.apps.googleusercontent.com";
  nativeModule(true);
  mockGoogle.hasPlayServices.mockResolvedValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
  for (const mock of Object.values(mockGoogle)) mock.mockReset();
});

describe("isGoogleSignInAvailable", () => {
  it("is false in Expo Go, where loading the library would throw", () => {
    expect(isGoogleSignInAvailable()).toBe(true);
    nativeModule(false);
    expect(isGoogleSignInAvailable()).toBe(false);
  });

  it("needs the web client, and on iOS the iOS one", () => {
    mockIds.ios = undefined;
    jest.replaceProperty(Platform, "OS", "android");
    expect(isGoogleSignInAvailable()).toBe(true);
    jest.replaceProperty(Platform, "OS", "ios");
    expect(isGoogleSignInAvailable()).toBe(false);
    mockIds.ios = "ios.apps.googleusercontent.com";
    mockIds.web = undefined;
    expect(isGoogleSignInAvailable()).toBe(false);
  });
});

describe("pickGoogleAccount", () => {
  it("asks for a token meant for the API's client", async () => {
    mockGoogle.signIn.mockResolvedValue({
      type: "success",
      data: { idToken: "jwt" },
    });

    await expect(pickGoogleAccount()).resolves.toBe("jwt");
    expect(mockGoogle.configure).toHaveBeenCalledWith({
      webClientId: "web.apps.googleusercontent.com",
      iosClientId: "ios.apps.googleusercontent.com",
    });
  });

  it("closing the picker is not an error", async () => {
    mockGoogle.signIn.mockResolvedValueOnce({ type: "cancelled", data: null });
    await expect(pickGoogleAccount()).resolves.toBeNull();
    mockGoogle.signIn.mockRejectedValueOnce({ code: "cancelled" });
    await expect(pickGoogleAccount()).resolves.toBeNull();
  });

  it("says when Play services are missing", async () => {
    mockGoogle.hasPlayServices.mockRejectedValue({ code: "no-play" });
    const error: unknown = await pickGoogleAccount().catch((e: unknown) => e);
    expect(googleErrorMessage(error)).toMatch(/Google Play/);
  });

  it("fails on an answer without an ID token, and in a build without Google", async () => {
    mockGoogle.signIn.mockResolvedValue({
      type: "success",
      data: { idToken: null },
    });
    await expect(pickGoogleAccount()).rejects.toThrow(/ID token/);
    nativeModule(false);
    await expect(pickGoogleAccount()).rejects.toThrow(/not configured/);
  });
});

describe("forgetGoogleAccount", () => {
  it("signs out of Google, and never rejects", async () => {
    mockGoogle.signOut.mockResolvedValueOnce(null);
    await forgetGoogleAccount();
    expect(mockGoogle.signOut).toHaveBeenCalledTimes(1);
    mockGoogle.signOut.mockRejectedValueOnce(new Error("x"));
    await expect(forgetGoogleAccount()).resolves.toBeUndefined();
  });
});

describe("googleErrorMessage", () => {
  const api = (status: number, code: string) =>
    new ApiError({ status, code, message: "x" });

  it.each([
    [api(409, "EMAIL_TAKEN"), /kata sandi/],
    [api(401, "EMAIL_UNVERIFIED"), /belum memverifikasi/],
    [api(404, "NOT_FOUND"), /tidak tersedia/],
    [api(0, "NETWORK_ERROR"), /koneksi internet/],
    [new Error("x"), /tidak berhasil/],
  ])("%s", (error, text) => {
    expect(googleErrorMessage(error)).toMatch(text);
  });
});
