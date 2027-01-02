// Checkout, at /checkout. Every route in app/(pembeli) is the buyer's own,
// behind RequireSession; the group's name adds nothing to the address.
import { RequireSession } from "@/features/auth/components/RequireSession";
import { CheckoutView } from "@/features/checkout/components/CheckoutView";

export default function CheckoutScreen() {
  return (
    <RequireSession returnTo="/checkout">
      {(userId) => <CheckoutView userId={userId} />}
    </RequireSession>
  );
}
