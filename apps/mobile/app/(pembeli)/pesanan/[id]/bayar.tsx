// Midtrans' page for this order, at /pesanan/<id>/bayar, a modal over the
// payment screen. A guest who opens the link comes back to that screen, not
// straight into a payment page.
import { useLocalSearchParams } from "expo-router";

import { RequireSession } from "@/features/auth/components/RequireSession";
import { PaymentWebView } from "@/features/orders/components/PaymentWebView";

export default function PayScreen() {
  const { id } = useLocalSearchParams<"/pesanan/[id]/bayar">();
  return (
    <RequireSession returnTo={`/pesanan/${id}/pembayaran`}>
      {(userId) => <PaymentWebView userId={userId} orderId={id} />}
    </RequireSession>
  );
}
