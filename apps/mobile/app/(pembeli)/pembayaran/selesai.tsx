// goshop://pembayaran/selesai?order_id=…, the deep link after paying. The
// same path as the storefront's finish page.
import { useLocalSearchParams } from "expo-router";

import { RequireSession } from "@/features/auth/components/RequireSession";
import { PaymentReturn } from "@/features/orders/components/PaymentReturn";

export default function PaymentReturnScreen() {
  const { order_id: orderId } = useLocalSearchParams<{ order_id?: string }>();
  return (
    <RequireSession
      returnTo={
        orderId === undefined
          ? "/pesanan"
          : `/pembayaran/selesai?order_id=${orderId}`
      }
    >
      {(userId) => <PaymentReturn userId={userId} midtransOrderId={orderId} />}
    </RequireSession>
  );
}
