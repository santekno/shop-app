/**
 * Whether `url` is a Midtrans page the buyer may be sent to: HTTPS, on
 * midtrans.com or one of its subdomains (app.sandbox.midtrans.com in the
 * sandbox). The URL comes from our own API, which got it from Midtrans;
 * checking it anyway means a bad row or a bug can never turn "Bayar" into
 * a redirect to another site.
 */
export const isMidtransUrl = (url: string): boolean => {
  try {
    const { protocol, hostname } = new URL(url);
    return (
      protocol === "https:" &&
      (hostname === "midtrans.com" || hostname.endsWith(".midtrans.com"))
    );
  } catch {
    return false;
  }
};
