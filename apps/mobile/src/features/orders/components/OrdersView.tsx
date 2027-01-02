import { FlashList } from "@shopify/flash-list";
import type { ListRenderItem } from "@shopify/flash-list";
import { formatRupiah, ORDER_STATUS_LABEL } from "@goshop/shared";
import type { OrderSummary } from "@goshop/shared";
import { useInfiniteQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, RefreshControl, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { SectionStatus } from "@/components/SectionStatus";
import { EmptyResult, LoadingState } from "@/components/StatusMessage";
import { queryView } from "@/lib/query-state";
import { ordersQuery } from "../api/queries";
import { formatDateTime } from "../format";

const renderOrder: ListRenderItem<OrderSummary> = ({ item }) => {
  const status = ORDER_STATUS_LABEL[item.status];
  const total = formatRupiah(item.total);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Pesanan ${item.code}, ${status}, ${total}`}
      onPress={() => {
        router.push({ pathname: "/pesanan/[id]", params: { id: item.id } });
      }}
      className="mb-3 gap-1 rounded-lg border border-border bg-card p-4 active:bg-accent dark:border-border-dark dark:bg-card-dark dark:active:bg-accent-dark"
    >
      <View className="flex-row justify-between gap-3">
        <Text className="font-sans text-base font-semibold text-foreground dark:text-foreground-dark">
          {item.code}
        </Text>
        <Text className="font-sans text-base text-foreground dark:text-foreground-dark">
          {total}
        </Text>
      </View>
      <Text className="font-sans text-sm text-muted-foreground dark:text-muted-foreground-dark">
        {status} · {formatDateTime(item.created_at)}
      </Text>
    </Pressable>
  );
};
const orderKey = (order: OrderSummary) => order.id;

/** "Pesanan saya": newest first, the next page near the end of the list. */
export function OrdersView({ userId }: { userId: string }) {
  const query = useInfiniteQuery(ordersQuery(userId));
  const view = queryView(query);
  if (view !== "ready") {
    return (
      <View className="flex-1 items-center justify-center">
        <SectionStatus
          view={view}
          what="pesanan"
          error={query.error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      </View>
    );
  }
  const more = () => {
    if (query.hasNextPage && !query.isFetchingNextPage) {
      void query.fetchNextPage();
    }
  };
  return (
    <FlashList
      data={query.data?.pages.flatMap((page) => page.data) ?? []}
      renderItem={renderOrder}
      keyExtractor={orderKey}
      contentContainerStyle={{ padding: 16 }}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching && !query.isFetchingNextPage}
          onRefresh={() => {
            void query.refetch();
          }}
        />
      }
      ListEmptyComponent={
        <EmptyResult
          title="Belum ada pesanan"
          action={{
            label: "Lihat produk",
            onPress: () => {
              router.navigate("/");
            },
          }}
        />
      }
      ListFooterComponent={
        query.isFetchingNextPage ? (
          <LoadingState label="Memuat pesanan berikutnya…" />
        ) : query.isFetchNextPageError ? (
          // Not retried by scrolling: the button says what happened.
          <Button
            variant="outline"
            label="Gagal memuat. Coba lagi"
            onPress={more}
          />
        ) : null
      }
      onEndReached={() => {
        if (!query.isFetchNextPageError) more();
      }}
      onEndReachedThreshold={0.5}
    />
  );
}
