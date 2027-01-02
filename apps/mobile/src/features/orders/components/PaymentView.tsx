import { formatRupiah, paymentOutcome } from "@goshop/shared";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Text } from "react-native";

import { Button } from "@/components/Button";
import { Panel } from "@/components/Panel";
import { ScreenScroll } from "@/components/ScreenScroll";
import { paymentQuery } from "../api/queries";
import { useOrderPolling } from "../hooks/useOrderPolling";
import { OrderStatusMessage } from "./OrderStatusMessage";
import { PayButton } from "./PayButton";
import { PaymentStatus } from "./PaymentStatus";

/**
 * Has it been paid? The screen under Midtrans' page, and where the deep
 * link lands. It shows what the API says about the order and never what a
 * URL says.
 */
export function PaymentView({
  userId,
  orderId,
}: {
  userId: string;
  orderId: string;
}) {
  const { query, pending, stopped, checkAgain } = useOrderPolling(
    userId,
    orderId,
  );
  // Only read: whether the last payment was the test gateway's. Starting a
  // payment is the payment page's job.
  const { data: payment } = useQuery({
    ...paymentQuery(userId, orderId),
    enabled: false,
  });
  const order = query.data;
  if (order === undefined) return <OrderStatusMessage query={query} />;
  return (
    <ScreenScroll>
      <Panel>
        <Text className="font-sans text-base text-foreground dark:text-foreground-dark">
          Pesanan {order.code} · {formatRupiah(order.totals.total)}
        </Text>
        <PaymentStatus order={order} checkedAt={query.dataUpdatedAt} />
        {pending && (
          <Text className="font-sans text-sm text-muted-foreground dark:text-muted-foreground-dark">
            {stopped
              ? "Pemeriksaan otomatis berhenti."
              : "Status diperiksa otomatis."}
          </Text>
        )}
        {stopped && (
          <Button
            variant="outline"
            label="Periksa lagi"
            busy={query.isFetching}
            onPress={checkAgain}
          />
        )}
        {pending && payment?.provider === "fake" && (
          <Text
            selectable
            className="rounded-md bg-muted p-3 font-mono text-sm text-foreground dark:bg-muted-dark dark:text-foreground-dark"
          >
            Mode uji. Bayar dari terminal: make fake-pay order={order.code}
          </Text>
        )}
        <PayButton order={order} checkedAt={query.dataUpdatedAt} />
        <Button
          variant="outline"
          label={
            paymentOutcome(order) === "paid"
              ? "Lihat pesanan"
              : "Lihat rincian pesanan"
          }
          onPress={() => {
            router.navigate({
              pathname: "/pesanan/[id]",
              params: { id: order.id },
            });
          }}
        />
      </Panel>
    </ScreenScroll>
  );
}
