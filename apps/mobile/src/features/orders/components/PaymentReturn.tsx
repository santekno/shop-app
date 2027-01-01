import { useInfiniteQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";

import { SectionStatus } from "@/components/SectionStatus";
import { LoadingState } from "@/components/StatusMessage";
import { queryView } from "@/lib/query-state";
import { ordersQuery } from "../api/queries";
import { findOrder } from "../find-order";

/**
 * goshop://pembayaran/selesai?order_id=GS-…: the way back into the app from
 * outside it, such as the "Buka di aplikasi" button on the website's own
 * finish page. (Inside the app's WebView the finish URL is caught before it
 * loads, and this screen is not needed.)
 *
 * `order_id` only picks one of the buyer's latest orders. Nothing in the
 * link says "paid": the payment screen asks the API. An order that is not
 * there leads to the history.
 */
export function PaymentReturn({
  userId,
  midtransOrderId,
}: {
  userId: string;
  midtransOrderId: string | undefined;
}) {
  const query = useInfiniteQuery(ordersQuery(userId));
  const view = queryView(query);
  // Not from the cache: the order may be newer than it.
  const ready = view === "ready" && !query.isFetching;
  const orders = query.data?.pages.flatMap((page) => page.data) ?? [];
  const order = findOrder(orders, midtransOrderId);
  const orderId = order?.id;

  useEffect(() => {
    if (!ready) return;
    if (orderId === undefined) {
      router.replace("/pesanan");
      return;
    }
    // Back to the payment screen if it is open below (the modal goes with
    // it), otherwise in place of this one.
    router.dismissTo({
      pathname: "/pesanan/[id]/pembayaran",
      params: { id: orderId },
    });
  }, [ready, orderId]);

  return (
    <View className="flex-1 items-center justify-center">
      {view === "ready" || view === "loading" ? (
        <LoadingState label="Mencari pesanan Anda…" />
      ) : (
        <SectionStatus
          view={view}
          what="pesanan"
          error={query.error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      )}
    </View>
  );
}
