// Has this order been paid? At /pesanan/<id>/pembayaran.
import { useLocalSearchParams } from "expo-router";

import { RequireSession } from "@/features/auth/components/RequireSession";
import { PaymentView } from "@/features/orders/components/PaymentView";

export default function PaymentScreen() {
  const { id } = useLocalSearchParams<"/pesanan/[id]/pembayaran">();
  return (
    <RequireSession returnTo={`/pesanan/${id}/pembayaran`}>
      {(userId) => <PaymentView userId={userId} orderId={id} />}
    </RequireSession>
  );
}
