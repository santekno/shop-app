// Where the refresh token lives between two launches: expo-secure-store,
// the iOS Keychain and, on Android, a value encrypted with a key from the
// Android Keystore. Never AsyncStorage: that is a plain file.
//
// Only the refresh token is stored. The access token lives in memory
// (session-manager.ts): it is valid for 15 minutes, and a launch gets a
// new one anyway.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

/** What the session manager needs from the phone's storage. */
export interface TokenStore {
  /** The stored refresh token, or null. Never rejects. */
  read: () => Promise<string | null>;
  /** Replaces the stored token. Rejects when the phone refuses. */
  write: (refreshToken: string) => Promise<void>;
  /** Forgets it. Never rejects. */
  clear: () => Promise<void>;
}

export const REFRESH_TOKEN_KEY = "goshop.refresh-token";

/** Says "this installation has run before". Not a secret, so AsyncStorage. */
export const INSTALLED_KEY = "goshop.installed.v1";

/**
 * WHEN_UNLOCKED_THIS_DEVICE_ONLY (iOS): readable only while the phone is
 * unlocked, and never copied to another phone through a backup or iCloud
 * Keychain. On Android the config plugin keeps the value out of Auto
 * Backup (app.config.ts); this option does nothing there.
 */
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

/**
 * A reinstalled app must not find the previous installation's session. iOS
 * keeps Keychain items after the app is deleted; AsyncStorage goes with
 * the app. So a missing marker means a fresh installation, whatever the
 * Keychain says, and the token found there is deleted.
 */
const forgetPreviousInstallation = async (): Promise<void> => {
  if ((await AsyncStorage.getItem(INSTALLED_KEY)) !== null) return;
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY, OPTIONS);
  await AsyncStorage.setItem(INSTALLED_KEY, "1");
};

export const secureTokenStore: TokenStore = {
  read: async () => {
    try {
      await forgetPreviousInstallation();
      return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY, OPTIONS);
    } catch {
      // An unreadable value (Android can lose the Keystore key when the
      // lock screen is reset) is no session: the buyer logs in again.
      return null;
    }
  },
  write: (refreshToken) =>
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken, OPTIONS),
  clear: async () => {
    try {
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY, OPTIONS);
    } catch {
      // Nothing more the app can do; the server side is revoked as well.
    }
  },
};
