// Google sign-in on the phone: the account picker of the operating system,
// not a web page. Google answers with an ID token, and the GoShop API
// verifies it (POST /v1/auth/google).
//
// The audience is the detail that makes it work. The API accepts ID tokens
// issued to one client only, its GOOGLE_CLIENT_ID (the *web* client). The
// app is known to Google by its own Android and iOS clients, and asks for
// a token meant for the web client by passing `webClientId`.
import { authErrorMessage, isApiError } from "@goshop/shared";
import { Platform, TurboModuleRegistry } from "react-native";

import { googleIosClientId, googleWebClientId } from "@/config/env";

type GoogleModule = typeof import("@react-native-google-signin/google-signin");

/**
 * The library, or null where its native code is missing (Expo Go). It looks
 * for that code when it is loaded and throws without it, so it is loaded
 * here, on demand, and not with an import at the top of the file.
 */
const loadGoogle = (): GoogleModule | null => {
  if (TurboModuleRegistry.get("RNGoogleSignin") === null) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("@react-native-google-signin/google-signin") as GoogleModule;
};

/** iOS needs its own client too; Android is known by package and certificate. */
const isConfigured = (): boolean =>
  googleWebClientId !== undefined &&
  (Platform.OS !== "ios" || googleIosClientId !== undefined);

/** Whether to offer the button: configured, and the build contains it. */
export const isGoogleSignInAvailable = (): boolean =>
  isConfigured() && loadGoogle() !== null;

/** The phone has no (recent enough) Google Play services. */
export class GooglePlayServicesError extends Error {
  constructor() {
    super("Google Play services are not available");
    this.name = "GooglePlayServicesError";
  }
}

/**
 * Shows the account picker. Resolves to Google's ID token, or to null when
 * the buyer closed the picker: changing one's mind is not an error.
 */
export const pickGoogleAccount = async (): Promise<string | null> => {
  const google = loadGoogle();
  if (google === null || !isConfigured()) {
    throw new Error("Google sign-in is not configured in this build");
  }
  const { GoogleSignin, isErrorWithCode, statusCodes } = google;
  GoogleSignin.configure({
    webClientId: googleWebClientId,
    iosClientId: googleIosClientId,
  });
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const answer = await GoogleSignin.signIn();
    if (answer.type !== "success") return null;
    if (answer.data.idToken === null) {
      throw new Error("Google answered without an ID token");
    }
    return answer.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) return null;
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new GooglePlayServicesError();
      }
    }
    throw error;
  }
};

/**
 * Forgets which Google account this app used, so the next person is asked
 * to choose. Called when the session ends. Never rejects.
 */
export const forgetGoogleAccount = async (): Promise<void> => {
  if (googleWebClientId === undefined) return;
  try {
    await loadGoogle()?.GoogleSignin.signOut();
  } catch {
    // The GoShop session is over either way.
  }
};

/** A sentence for a Google sign-in that failed. */
export const googleErrorMessage = (error: unknown): string => {
  if (error instanceof GooglePlayServicesError) {
    return "Layanan Google Play di HP ini belum tersedia atau perlu diperbarui. Masuk dengan email saja.";
  }
  if (isApiError(error, "EMAIL_TAKEN")) {
    return "Email Google ini sudah punya akun GoShop dengan kata sandi. Masuk dengan email dan kata sandi Anda.";
  }
  if (isApiError(error, "EMAIL_UNVERIFIED")) {
    return "Google belum memverifikasi email akun ini. Pakai akun Google lain.";
  }
  if (isApiError(error, "NOT_FOUND")) {
    return "Login Google sedang tidak tersedia. Masuk dengan email saja.";
  }
  if (isApiError(error, "NETWORK_ERROR", "CLIENT_TIMEOUT", "RATE_LIMITED")) {
    return authErrorMessage(error);
  }
  return "Login Google tidak berhasil. Coba lagi, atau masuk dengan email.";
};
