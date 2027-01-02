import Link from "next/link";
import { Redirect } from "@/components/navigation/Redirect.tsx";
import { useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/Card.tsx";
import { ORDERS_PATH, paymentPath } from "../paths.ts";
import { findPaymentReturn } from "../payment-state.ts";

/**
 * The same place in the mobile app (Bab 15): its URL scheme and this page's
 * path. Only the order id goes along, encoded; the app asks the API too.
 */
const appLink = (orderId: string): string =>
  `goshop://pembayaran/selesai?${new URLSearchParams({ order_id: orderId }).toString()}`;

/**
 * /pembayaran/selesai: where Midtrans sends the buyer back (the "Finish
 * Redirect URL" of the Snap settings), with `?order_id=GS-…-K3D9QX&
 * status_code=…&transaction_status=…`.
 *
 * It reads only `order_id`, and only to find the order the buyer left to
 * pay (remembered in this tab by usePayOrder), then goes on to that
 * order's payment page, which asks the API. `transaction_status` is
 * ignored on purpose: it is part of a URL, and a URL proves nothing.
 *
 * A buyer who comes back in another tab, or whose storage is blocked, has
 * nothing remembered; the page says where to look instead of guessing. One
 * who started in the mobile app and ended up in the browser (a wallet or a
 * bank that came back here) gets a link into the app. It is a link to
 * press, not a redirect: without the app a custom scheme leads nowhere.
 */
export function PaymentReturnPage() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order_id");
  const payment = findPaymentReturn(orderId);

  if (payment !== null) {
    return <Redirect to={paymentPath(payment.orderId)} />;
  }
  return (
    <Card>
      <h1 tabIndex={-1} className="mb-4">
        Pembayaran
      </h1>
      <p>
        Terima kasih. Status pembayaran Anda diperbarui begitu GoShop menerima
        konfirmasi dari Midtrans; Anda juga akan mendapat email.
      </p>
      <p className="mt-2">
        <Link href={ORDERS_PATH}>Lihat pesanan saya</Link>
      </p>
      {orderId !== null && (
        <p className="mt-2">
          Membayar dari aplikasi GoShop?{" "}
          <a href={appLink(orderId)}>Buka di aplikasi</a>
        </p>
      )}
    </Card>
  );
}
