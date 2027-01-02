# Bab 15 — Auth, keranjang & checkout di mobile

Branch: `bab-15` (from `bab-14` @ `63bb08f`)

Plan approved by the author on 2027-01-02: `openspec/changes/goshop-fullstack-series/bab-15-plan.md` in `santekno/hugo-blog`.

## Gate: **passed for Android**, open for iOS and for real payment and Google accounts

The chapter was merged before anything native had run, at the author's request. On 2027-01-02 it ran on an Android 14 emulator in GitHub Actions (`.github/workflows/native-android.yml`): x86_64, a release build, against the Compose API with the fake payment gateway.

| Stage | Result | Notes |
|---|---|---|
| 0 build/lint | pass, except `docker-build` (not run: no Docker here) | `lint` and `typecheck` in every workspace, `expo export` and `expo prebuild` for Android and iOS. `expo install --check` could not reach Expo's server; the versions are those of SDK 58's `bundledNativeModules.json`, or newer patches |
| 1 unit tests | pass | 776 Jest tests in `apps/mobile`, every file at 70% or more; 740 in `packages/shared`, 1033 in `apps/web`, 1446 in `apps/admin` |
| 2 DB audit | no SQL change | No migration, no query and no OpenAPI change |
| 3 integration | partly | The app's own session, cart, checkout and order code ran once against a real API (PostgreSQL, Redis, test gateway): see below. Playwright: the 11 storefront specs that touch login, cart, checkout, payment and orders passed (44 tests, Chromium) on the built storefront. The rest of the suite and `make test-integration` were not run; `apps/api` has no change in this chapter |
| 4 quality review | not run as a separate agent | The author of the code also checked it; twelve mutations were all caught by the tests |

**Checked SHA:** `a72bdcae246a070e88205d3fe043d4597671a639` (2027-01-02). This file came after it.

### The run against a real API

A guest's cart, registration, login and merge; the wishlist; address, courier, preview; the same checkout sent twice (one order); `pay` twice (one payment); `fake-pay`; the order paid; "Beli lagi". Then an access token that really expired (one minute): four requests, one refresh, a new token stored. After the logout the old access token got 401, and a used refresh token ended the session at the next restore. It ran in Node with the Keychain as a mock, so it says nothing about the phone.

### On the emulator

`scripts/native-check.sh` runs all of it, and passes: the eight flows of Bab 14; the checkout from a guest's cart to a paid order and "Beli lagi"; `goshop://` links with the app open and closed; a launch in airplane mode and the session that comes back with the network; the session in the real Keystore after a forced stop; the fingerprint switch with an enrolled finger; twenty clean launches; and twenty first searches whose cards must be on the screen. On iOS the app builds and starts on a simulator (`native-ios.yml`), without an API.

One launch in an earlier run died with a SIGSEGV on the main thread, with Hermes frames on a fiber stack. It matches react-native-reanimated issue 10960 (GWP-ASan on x86_64 emulators, about 1% of launches). Forty launches after it did not repeat it, so this is a likely cause, not a proven one.

### Still to do by hand

1. With sandbox keys (`APP_PAYMENT_PROVIDER=midtrans`): Snap in the WebView, a card's 3-D Secure page, GoPay.
2. With the Google client IDs: "Masuk dengan Google".
3. A payment confirmed with the finger, and one refused with another finger.
4. iOS: the flows, Keychain, Face ID, links.
5. A real phone.

## What the checks changed

- **A product card could stay transparent** (Bab 14): its `entering` fade got stuck while the list's data changed. 17 of 69 first searches showed an empty list, 0 of 41 without the fade.
- **"Terapkan" was off the screen** (Bab 14): the filter sheet was laid out for its taller snap point.
- **"Lihat keranjang" appeared below the screen's edge**, so a press on "Tambah ke keranjang" seemed to do nothing. It is beside the button now (`AddToCart.tsx`).
- **"Periksa lagi" left its own screen.** `unresolved` was derived from the mutation's error, which clears at the next attempt, so the screen fell back to the checkout form, and with the order already placed that form says the cart is empty. It is state of its own now (`usePlaceOrder.ts`).

## Decisions

- **The buyer's rules moved to `packages/shared`** (order status, shipping choice, error sentences, polling, optimistic cart, the refresh interceptor). They were in `apps/web`; the app needs the same ones, and two copies of "may this order still be paid" would drift. `apps/web` changed its imports only.
- **Wallets by scheme, pages by https.** The plan spoke of a list of domains. A bank's 3-D Secure page can be on any domain, and Midtrans asks apps to allow it, so the WebView loads every https page and lists the app schemes instead.
- **No change to the API.** One finish URL, one Google audience, rotation without a grace window (ADR 0005).
- **`@react-native-google-signin/google-signin` 17.0.0.** Its compatibility with React Native 0.88 is its package metadata's word plus a build that starts on both platforms; its account sheet has not been opened.

## Notes

- **Commit scopes:** the code was written as one piece and committed by area, so several commits serve more than one article and the commits before the last were not tested one by one.
- **`apps/admin`** reported one unhandled error in `App.test.tsx` during a run of every workspace at once, with all tests passing: `assert(!this.aborted)` inside `undici` 8.12.3, which jsdom brings. The trace fits the live event stream being cancelled at the logout, but this is a reading, not a proof: it did not come back in 12 runs under full CPU load, nor in 400 cancelled streams. `undici` 8.14.1 has the same assertion, so an upgrade is no fix. Nothing was changed; this chapter does not touch `apps/admin`.

## Articles → code

Paths are relative to `apps/mobile` unless they start with another top folder.

| Artikel | Topic | Files | Commit |
|---|---|---|---|
| 01 | Protected route group | `app/(pembeli)/`, `src/features/auth/components/RequireSession.tsx`, `src/features/auth/return-to.ts` | `fb09b36` |
| 02 | Login and register forms | `app/masuk.tsx`, `app/daftar.tsx`, `src/features/auth/components/`, `src/components/FormTextField.tsx` | `0487ddd` |
| 03 | Tokens in expo-secure-store | `src/features/auth/token-store.ts` | `427b016` |
| 04 | Automatic refresh | `src/features/auth/session-manager.ts`, `packages/shared/src/api/auth-client.ts` | `427b016`, `4b3f388` |
| 05 | Google sign-in | `src/features/auth/google.ts`, `app.config.ts` | `033cf58` |
| 06 | Cart with Zustand persist | `src/features/cart/cart-store.ts`, `src/features/cart/hooks/` | `43a7bb3` |
| 07 | Guest cart merge | `src/features/cart/merge-guest-cart.ts`, `src/lib/session-wiring.ts` | `43a7bb3` |
| 08 | Address and courier | `src/features/checkout/` | `e2ef33b` |
| 09 | Midtrans in a WebView | `src/features/orders/components/PaymentWebView.tsx`, `src/features/orders/payment-navigation.ts` | `428af09` |
| 10 | Deep link back | `app/(pembeli)/pembayaran/selesai.tsx`, `src/features/orders/find-order.ts`, `apps/web/src/features/orders/components/PaymentReturnPage.tsx` | `428af09`, `08cb198` |
| 11 | Order status and history | `src/features/orders/components/`, `src/features/orders/hooks/useOrderPolling.ts` | `428af09` |
| 12 | Biometric confirmation | `src/features/confirm/` | `e27a238` |
| 13 | Network errors | `src/lib/failure.ts`, `src/features/checkout/hooks/usePlaceOrder.ts`, `src/features/checkout/components/UnresolvedOrder.tsx` | `e2ef33b` |
| 14 | Maestro checkout flow | `.maestro/checkout/`, `.maestro/biometrics/`, `scripts/mobile-checkout-e2e.sh`, `scripts/native-check.sh` | `615d081` |
| 15 | Recap and reorder | `src/features/orders/reorder.ts`, `src/features/orders/components/ReorderButton.tsx` | `428af09` |
