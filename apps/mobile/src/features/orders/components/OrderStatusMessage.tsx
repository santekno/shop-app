import { isApiError } from "@goshop/shared";
import type { Order } from "@goshop/shared";
import type { UseQueryResult } from "@tanstack/react-query";
import { View } from "react-native";

import { SectionStatus } from "@/components/SectionStatus";
import { EmptyState } from "@/components/StatusMessage";
import { queryView } from "@/lib/query-state";

/** One order's screen before there is an order to show. */
export function OrderStatusMessage({
  query,
}: {
  query: UseQueryResult<Order>;
}) {
  const view = queryView(query);
  return (
    <View className="flex-1 items-center justify-center p-4">
      {isApiError(query.error, "NOT_FOUND") ? (
        // Someone else's order answers the same: the API does not tell.
        <EmptyState message="Pesanan ini tidak ditemukan." />
      ) : (
        <SectionStatus
          view={view === "ready" ? "loading" : view}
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
