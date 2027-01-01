// The address book, at /alamat: the saved addresses, and adding one.
import { RequireSession } from "@/features/auth/components/RequireSession";
import { AddressBook } from "@/features/checkout/components/AddressBook";

export default function AddressesScreen() {
  return (
    <RequireSession returnTo="/alamat">
      {(userId) => <AddressBook userId={userId} />}
    </RequireSession>
  );
}
