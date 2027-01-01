import { cartErrorMessage } from "@goshop/shared";
import type { Order } from "@goshop/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Text, View } from "react-native";

import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import {
  CART_MUTATIONS,
  CART_SCOPE,
  sendAddToCart,
} from "@/features/cart/hooks/useAddToCart";
import { ANSWER_NOW } from "@/lib/mutation-options";
import { queryKeys } from "@/lib/query-keys";
import { reorder } from "../reorder";

/**
 * "Beli lagi". Everything in the cart: on to the cart. Something missing:
 * stay, say which lines and why, and let the buyer go to the cart.
 *
 * One mutation for the whole order, in the cart's queue (`scope`). Without
 * it, two presses, or an add from another screen, would interleave.
 */
export function ReorderButton({ order }: { order: Order }) {
  const client = useQueryClient();
  const again = useMutation({
    ...ANSWER_NOW,
    mutationKey: [...CART_MUTATIONS, "reorder"],
    scope: CART_SCOPE,
    mutationFn: () => reorder(order.items, sendAddToCart),
    onSuccess: (results) => {
      if (results.every(({ problem }) => problem === null)) {
        router.navigate("/keranjang");
      }
    },
    // After a failure too: the lines before it are in the cart.
    onSettled: () => client.invalidateQueries({ queryKey: queryKeys.cart.all }),
  });
  const missing = (again.data ?? []).filter(({ problem }) => problem !== null);
  const added = (again.data ?? []).length - missing.length;
  return (
    <>
      {missing.length > 0 && (
        <View accessibilityLiveRegion="polite" className="gap-1">
          <Text className="font-sans text-base font-semibold text-foreground dark:text-foreground-dark">
            {String(added)} dari {String(again.data?.length ?? 0)} barang masuk
            ke keranjang.
          </Text>
          {missing.map(({ item, problem }) => (
            <Text
              key={item.id}
              className="font-sans text-sm text-destructive dark:text-destructive-dark"
            >
              {item.product_name} ({item.variant_name}): {problem}
            </Text>
          ))}
          {added > 0 && (
            <Button
              variant="outline"
              label="Lihat keranjang"
              onPress={() => {
                router.navigate("/keranjang");
              }}
            />
          )}
        </View>
      )}
      {again.isError && <FormAlert message={cartErrorMessage(again.error)} />}
      <Button
        variant="outline"
        label={again.isPending ? "Menambahkan…" : "Beli lagi"}
        busy={again.isPending}
        onPress={() => {
          again.mutate();
        }}
      />
    </>
  );
}
