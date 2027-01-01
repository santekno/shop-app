import { canStartPayment, payButtonText } from "@goshop/shared";
import type { Order } from "@goshop/shared";

import { Button } from "@/components/Button";
import { confirmPayment } from "@/features/confirm/confirm-payment";
import { openPayment } from "../open-payment";

/** "Bayar sekarang", only while the order can still be paid. */
export function PayButton({
  order,
  checkedAt,
}: {
  order: Order;
  /** When the API last answered: the deadline is judged at that moment. */
  checkedAt: number;
}) {
  if (!canStartPayment(order, checkedAt)) return null;
  const pay = async () => {
    if (await confirmPayment()) openPayment(order.id);
  };
  return <Button label={payButtonText(order)} onPress={() => void pay()} />;
}
