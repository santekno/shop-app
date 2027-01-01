import { formatRupiah, orderStatusText } from "@goshop/shared";
import type { Order } from "@goshop/shared";
import { useQuery } from "@tanstack/react-query";
import { Text } from "react-native";

import { AmountRow } from "@/components/AmountRow";
import { Panel } from "@/components/Panel";
import { ScreenScroll } from "@/components/ScreenScroll";
import { orderQuery } from "../api/queries";
import { formatDateTime } from "../format";
import { OrderStatusMessage } from "./OrderStatusMessage";
import { PayButton } from "./PayButton";
import { ReorderButton } from "./ReorderButton";

const COURIER_NAME: Record<Order["shipping"]["courier"], string> = {
  jne: "JNE",
  jnt: "J&T Express",
  sicepat: "SiCepat",
};

/** The moments that have happened, oldest first. */
const timeline = (order: Order): [string, string][] =>
  (
    [
      ["Dibuat", order.created_at],
      ["Dibayar", order.paid_at],
      ["Dikirim", order.shipped_at],
      ["Selesai", order.completed_at],
      ["Dibatalkan", order.cancelled_at],
    ] satisfies [string, string | null][]
  ).flatMap(([label, at]) => (at === null ? [] : [[label, at]]));

const BODY = "font-sans text-base text-foreground dark:text-foreground-dark";

/**
 * One order. Everything shown is the order's own copy made at checkout:
 * names, prices and the address stay as they were when the buyer ordered.
 */
export function OrderDetailView({
  userId,
  orderId,
}: {
  userId: string;
  orderId: string;
}) {
  const query = useQuery({ ...orderQuery(userId, orderId), staleTime: 0 });
  const order = query.data;
  if (order === undefined) return <OrderStatusMessage query={query} />;
  const {
    address,
    courier,
    service,
    tracking_number: tracking,
  } = order.shipping;
  return (
    <ScreenScroll>
      <Panel title={order.code}>
        <Text className={`${BODY} font-semibold`}>
          {orderStatusText(order)}
        </Text>
        {timeline(order).map(([label, at]) => (
          <AmountRow key={label} label={label} value={formatDateTime(at)} />
        ))}
        <PayButton order={order} checkedAt={query.dataUpdatedAt} />
      </Panel>
      <Panel title="Barang">
        {order.items.map((item) => (
          <AmountRow
            key={item.id}
            label={`${item.product_name} (${item.variant_name}) × ${String(item.quantity)}`}
            value={formatRupiah(item.line_total)}
          />
        ))}
        <AmountRow
          label="Subtotal"
          value={formatRupiah(order.totals.subtotal)}
        />
        {order.voucher_code !== null && (
          <AmountRow
            label={`Diskon ${order.voucher_code}`}
            value={`−${formatRupiah(order.totals.discount)}`}
          />
        )}
        <AmountRow
          label="Ongkos kirim"
          value={formatRupiah(order.totals.shipping_fee)}
        />
        <AmountRow
          label="Total"
          value={formatRupiah(order.totals.total)}
          strong
        />
        <ReorderButton order={order} />
      </Panel>
      <Panel title="Pengiriman">
        <Text className={BODY}>
          {COURIER_NAME[courier]} {service}
        </Text>
        {tracking !== null && (
          <Text selectable className={BODY}>
            Resi {tracking}
          </Text>
        )}
        <Text className={BODY}>
          {address.recipient_name} · {address.phone}
          {"\n"}
          {address.street}, {address.city}, {address.province}{" "}
          {address.postal_code}
        </Text>
      </Panel>
    </ScreenScroll>
  );
}
