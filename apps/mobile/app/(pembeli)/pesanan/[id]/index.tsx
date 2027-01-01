// One order, at /pesanan/<id>.
import { useLocalSearchParams } from "expo-router";

import { RequireSession } from "@/features/auth/components/RequireSession";
import { OrderDetailView } from "@/features/orders/components/OrderDetailView";

export default function OrderScreen() {
  const { id } = useLocalSearchParams<"/pesanan/[id]">();
  return (
    <RequireSession returnTo={`/pesanan/${id}`}>
      {(userId) => <OrderDetailView userId={userId} orderId={id} />}
    </RequireSession>
  );
}
