// The order history, at /pesanan.
import { RequireSession } from "@/features/auth/components/RequireSession";
import { OrdersView } from "@/features/orders/components/OrdersView";

export default function OrdersScreen() {
  return (
    <RequireSession returnTo="/pesanan">
      {(userId) => <OrdersView userId={userId} />}
    </RequireSession>
  );
}
