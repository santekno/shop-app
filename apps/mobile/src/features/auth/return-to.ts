// Where to go after logging in. A protected screen sends the buyer to
// /masuk?kembali=/checkout, and the login screen brings them back.
import type { Href } from "expo-router";

/** The query parameter of /masuk that names the screen to go back to. */
export const RETURN_TO_PARAM = "kembali";

const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";

/**
 * The screens that may be named. An allow-list, because the value comes
 * from a URL and anyone can write a link: goshop://masuk?kembali=https://…
 * would otherwise open a stranger's page right after a genuine login
 * (router.replace opens an absolute URL in the browser).
 */
const ALLOWED = [
  /^\/(?:akun|alamat|checkout|keranjang|pesanan|wishlist)$/,
  new RegExp(`^/pesanan/${UUID}(?:/pembayaran)?$`),
  /^\/produk\/[a-z0-9]+(?:-[a-z0-9]+)*$/,
  /^\/pembayaran\/selesai\?order_id=[A-Z0-9-]{1,50}$/,
];

const HOME = "/akun";

/** `value` when it names one of our screens, otherwise the Akun tab. */
export const safeReturnPath = (value: string | undefined): Href =>
  value !== undefined && ALLOWED.some((pattern) => pattern.test(value))
    ? (value as Href)
    : HOME;

/** /masuk, with the screen to come back to after logging in. */
export const loginHref = (returnTo: string): Href => ({
  pathname: "/masuk",
  params: { [RETURN_TO_PARAM]: returnTo },
});
