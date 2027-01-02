// The app's identity and native configuration, read by every Expo command
// (start, prebuild, export) and by EAS Build. It is TypeScript rather than
// app.json so it can read the environment: EAS sets EAS_BUILD_PROFILE to the
// eas.json profile being built.
//
// android/ and ios/ are generated from this file by `npx expo prebuild`
// (Continuous Native Generation) and are not committed: a native setting
// lives here or in a config plugin, never in a hand-edited Gradle or Xcode
// file.
import type { ExpoConfig } from "expo/config";
import { colors } from "./src/theme/colors";
import { fonts } from "./src/theme/fonts";

// One identifier for both stores. Changing it after the first release makes
// a different app as far as Google Play and the App Store are concerned.
const APP_ID = "com.santekno.goshop";

// Which eas.json profile this configuration is for. EAS sets
// EAS_BUILD_PROFILE on every build it runs (in the cloud or with --local);
// APP_VARIANT names one for a command run by hand, such as
// `APP_VARIANT=production npx expo prebuild`. Neither set means a developer's
// machine (expo start, expo run:android).
const buildProfile =
  process.env.EAS_BUILD_PROFILE ?? process.env.APP_VARIANT ?? "development";
const isProduction = buildProfile === "production";

// The API URL itself is read in one place, src/config/env.ts. Here we only
// refuse to build a store release that would quietly talk to a developer's
// machine (the fallback in env.ts), or over plain http://, which a
// production build refuses below (no cleartext on Android, no ATS
// exception on iOS): it would build, then fail every request.
if (isProduction) {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  if (!apiUrl) {
    throw new Error(
      "EXPO_PUBLIC_API_URL must be set for a production build (an EAS environment variable or eas.json's env)",
    );
  }
  if (!apiUrl.startsWith("https://")) {
    throw new Error(
      `EXPO_PUBLIC_API_URL must be an https:// URL for a production build, not ${apiUrl}`,
    );
  }
}

// Google sign-in on iOS comes back to the app through a URL scheme: the iOS
// client ID with its parts reversed. Without one the plugin stays out, and
// so does the button (src/features/auth/google.ts).
const GOOGLE_SUFFIX = ".apps.googleusercontent.com";
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "";
if (googleIosClientId !== "" && !googleIosClientId.endsWith(GOOGLE_SUFFIX)) {
  throw new Error(
    `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID must end with ${GOOGLE_SUFFIX}`,
  );
}
const googlePlugin: [string, { iosUrlScheme: string }][] =
  googleIosClientId === ""
    ? []
    : [
        [
          "@react-native-google-signin/google-signin",
          {
            iosUrlScheme: `com.googleusercontent.apps.${googleIosClientId.slice(0, -GOOGLE_SUFFIX.length)}`,
          },
        ],
      ];

// What iOS shows when the app first asks for Face ID.
const FACE_ID_REASON =
  "GoShop memakai Face ID untuk mengonfirmasi pembayaran Anda.";

const config: ExpoConfig = {
  name: "GoShop",
  slug: "goshop",
  version: "1.0.0",
  // goshop://… links open the app (Expo Router turns them into routes).
  scheme: "goshop",
  // Native targets only: there is a web storefront already (apps/web).
  platforms: ["android", "ios"],
  orientation: "portrait",
  // Light or dark follows the device setting.
  userInterfaceStyle: "automatic",
  // The images are drawn from one mark by assets/brand/render.sh.
  // icon is iOS's (opaque, iOS rounds the corners) and the fallback for
  // any platform without its own.
  icon: "./assets/brand/icon.png",
  android: {
    package: APP_ID,
    // Two layers the launcher masks to its own shape: the mark (inside
    // the safe zone) over a plain brand colour. monochromeImage is the
    // Android 13+ "themed icon", tinted from the wallpaper.
    adaptiveIcon: {
      foregroundImage: "./assets/brand/adaptive-icon.png",
      monochromeImage: "./assets/brand/adaptive-icon.png",
      backgroundColor: colors.primary.DEFAULT,
    },
  },
  ios: {
    bundleIdentifier: APP_ID,
    supportsTablet: false,
    // iOS 18+ shows the dark variant when the home screen is dark.
    icon: {
      light: "./assets/brand/icon.png",
      dark: "./assets/brand/icon-dark.png",
    },
    // App Transport Security: HTTPS only, except for "local" hosts. Expo's
    // template allows those in every build (NSAllowsLocalNetworking), which
    // is how a development or preview build on the simulator reaches
    // http://localhost:8080. A store build talks to the public HTTPS API
    // only, so production turns the exception off.
    infoPlist: isProduction
      ? {
          NSAppTransportSecurity: {
            NSAllowsArbitraryLoads: false,
            NSAllowsLocalNetworking: false,
          },
        }
      : undefined,
  },
  plugins: [
    "expo-router",
    // The refresh token's store. The plugin also keeps its values out of
    // Android's Auto Backup: restored on another phone they could not be
    // decrypted. Both plugins write the same Face ID text in Info.plist,
    // so both are given ours; otherwise the later one puts its default.
    [
      "expo-secure-store",
      { faceIDPermission: FACE_ID_REASON, configureAndroidBackup: true },
    ],
    ["expo-local-authentication", { faceIDPermission: FACE_ID_REASON }],
    ...googlePlugin,
    "expo-status-bar",
    [
      "expo-build-properties",
      {
        android: {
          // Plain http:// (cleartext). Android blocks it from version 9 on,
          // except in a debug build, which Expo's template allows; a
          // preview APK is a release build, so without this it could not
          // reach http://10.0.2.2:8080. Production says "no" explicitly:
          // the app supports Android 7 (minSdk 24), where leaving it out
          // would mean "allowed".
          usesCleartextTraffic: !isProduction,
        },
      },
    ],
    // The launch screen, drawn by the OS before any JavaScript runs:
    // Android 12+'s SplashScreen API and iOS's launch storyboard. The
    // mark centred on the app's background colour, light or dark as
    // the device is set.
    [
      "expo-splash-screen",
      {
        image: "./assets/brand/splash-icon.png",
        imageWidth: 200,
        resizeMode: "contain",
        backgroundColor: colors.background.DEFAULT,
        dark: {
          image: "./assets/brand/splash-icon-dark.png",
          backgroundColor: colors.background.dark,
        },
      },
    ],
    // Inter, embedded in the native projects at build time (src/theme/
    // fonts.js): no loading at run time, so no screen ever draws before
    // its font is there. iOS takes the files; Android gets one
    // font-family resource named "Inter" with a weight per file, so
    // fontWeight picks the file there too.
    [
      "expo-font",
      {
        ios: { fonts: fonts.faces.map((face) => face.path) },
        android: {
          fonts: [
            {
              fontFamily: fonts.sans,
              fontDefinitions: fonts.faces.map((face) => ({
                path: face.path,
                weight: face.weight,
              })),
            },
          ],
        },
      },
    ],
  ],
  experiments: {
    // `expo start` writes .expo/types/router.d.ts from the files in app/,
    // so an href or a route parameter that does not exist fails tsc.
    typedRoutes: true,
  },
};

export default config;
