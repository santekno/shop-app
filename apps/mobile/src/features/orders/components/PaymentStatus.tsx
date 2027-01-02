import {
  paymentAttempt,
  paymentEndedUnpaid,
  paymentOutcome,
} from "@goshop/shared";
import type { Order, PaymentAttempt } from "@goshop/shared";
import { Text, View } from "react-native";

import { useAnnounceOnIos } from "@/lib/announce";
import { formatDateTime } from "../format";

const WAITING_TEXT: Record<PaymentAttempt, string> = {
  none: "Menunggu pembayaran.",
  open: "Menunggu pembayaran.",
  confirming: "Pembayaran sedang dikonfirmasi…",
  denied:
    "Pembayaran ditolak. Coba lagi, dengan metode pembayaran lain bila perlu.",
  failed: "Pembayaran gagal diproses. Silakan coba lagi.",
  cancelled: "Pembayaran dibatalkan. Anda masih bisa membayar pesanan ini.",
  expired:
    "Sesi pembayaran sebelumnya habis waktunya. Anda masih bisa membayar pesanan ini.",
};

const headline = (order: Order, deadlinePassed: boolean): string => {
  switch (paymentOutcome(order)) {
    case "paid":
      return "Pembayaran diterima. Terima kasih!";
    case "expired":
      return "Waktu pembayaran habis. Pesanan dibatalkan dan stoknya dikembalikan.";
    case "cancelled":
      return "Pesanan ini dibatalkan.";
    case "pending":
      return deadlinePassed
        ? "Batas waktu pembayaran sudah lewat. Menunggu konfirmasi akhir…"
        : WAITING_TEXT[paymentAttempt(order)];
  }
};

/**
 * The payment as the API has decided it. Announced when the sentence
 * changes, not at every poll: a poll with the same answer draws the same
 * text.
 */
export function PaymentStatus({
  order,
  checkedAt,
}: {
  order: Order;
  checkedAt: number;
}) {
  const outcome = paymentOutcome(order);
  const deadlinePassed = Date.parse(order.payment_expires_at) <= checkedAt;
  const text = headline(order, deadlinePassed);
  useAnnounceOnIos(text);
  const bad =
    outcome === "expired" ||
    outcome === "cancelled" ||
    (!deadlinePassed &&
      outcome === "pending" &&
      paymentEndedUnpaid(paymentAttempt(order)));
  return (
    <View className="gap-1">
      <Text
        accessibilityLiveRegion="polite"
        className={`font-sans text-lg font-semibold ${
          bad
            ? "text-destructive dark:text-destructive-dark"
            : "text-foreground dark:text-foreground-dark"
        }`}
      >
        {text}
      </Text>
      {outcome === "pending" && !deadlinePassed && (
        <Text className="font-sans text-sm text-muted-foreground dark:text-muted-foreground-dark">
          Bayar sebelum {formatDateTime(order.payment_expires_at)}.
        </Text>
      )}
      {outcome === "paid" && order.paid_at !== null && (
        <Text className="font-sans text-sm text-muted-foreground dark:text-muted-foreground-dark">
          Dibayar {formatDateTime(order.paid_at)}.
        </Text>
      )}
    </View>
  );
}
