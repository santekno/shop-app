// What the payment WebView does with each address it is asked to open
// (artikel 09). A WebView has no address bar: the buyer cannot see where
// they are, so the app decides what may be opened at all.

/** The path of the finish URL (the API's PaymentFinishPath). */
const FINISH_PATH = "/pembayaran/selesai";

/**
 * Apps a payment may continue in, by URL scheme: GoPay, ShopeePay, DANA,
 * OVO, LinkAja, and the two app stores (for a wallet not installed yet).
 * Anything else a page tries to open is ignored.
 */
const PAYMENT_SCHEMES = new Set([
  "gojek:",
  "gopay:",
  "shopeeid:",
  "shopeepay:",
  "dana:",
  "ovo:",
  "linkaja:",
  "market:",
  "itms-apps:",
]);

export type PaymentStep =
  /** Load it in the WebView. */
  | { kind: "load" }
  /** Hand it to another app, and stay. */
  | { kind: "open"; url: string; fallback: string | null }
  /** The buyer is done: close the WebView. */
  | { kind: "finish" }
  | { kind: "ignore" };

/**
 * Android's `intent:` URL, which Chrome understands and a WebView does not:
 * intent://pay?x=1#Intent;scheme=gojek;package=com.gojek.app;
 * S.browser_fallback_url=https%3A%2F%2F…;end. Rewritten as the scheme's
 * own URL, with the page to show when the app is missing.
 */
const readIntent = (url: string): { url: string; fallback: string | null } => {
  const [address = "", extras = ""] = url.split("#Intent;");
  const fields = new Map(
    extras.split(";").flatMap((pair) => {
      const at = pair.indexOf("=");
      return at === -1 ? [] : [[pair.slice(0, at), pair.slice(at + 1)]];
    }),
  );
  let fallback: string | null = null;
  try {
    fallback = decodeURIComponent(fields.get("S.browser_fallback_url") ?? "");
  } catch {
    // Not percent-encoded correctly: no fallback.
  }
  return {
    url: address.replace(/^intent:/, `${fields.get("scheme") ?? "intent"}:`),
    fallback: fallback?.startsWith("https://") === true ? fallback : null,
  };
};

const schemeOf = (url: string): string =>
  /^[a-z][a-z0-9+.-]*:/i.exec(url)?.[0].toLowerCase() ?? "";

/**
 * - The finish URL: done. Recognised by its path, on any host, because the
 *   app does not know the storefront's address; Midtrans' own hosts never
 *   use that path. What its query says (transaction_status) is not read:
 *   the API decides whether the order is paid.
 * - Any other https page: load it. A card payment passes through the
 *   bank's own 3-D Secure page, on a domain nobody can list in advance,
 *   and Midtrans asks apps to allow it. Plain http is refused.
 * - A wallet's scheme: to that app.
 * - Everything else (javascript:, file:, an unknown scheme): ignored.
 */
export const paymentStep = (url: string): PaymentStep => {
  const scheme = schemeOf(url);
  if (scheme === "https:") {
    try {
      return new URL(url).pathname === FINISH_PATH
        ? { kind: "finish" }
        : { kind: "load" };
    } catch {
      return { kind: "ignore" };
    }
  }
  if (url === "about:blank" || url === "about:srcdoc") return { kind: "load" };
  if (scheme === "goshop:") return { kind: "finish" };
  const target =
    scheme === "intent:" ? readIntent(url) : { url, fallback: null };
  return PAYMENT_SCHEMES.has(schemeOf(target.url))
    ? { kind: "open", ...target }
    : { kind: "ignore" };
};
