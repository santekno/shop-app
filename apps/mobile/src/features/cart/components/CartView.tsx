import { formatRupiah } from "@goshop/shared";
import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { SectionStatus } from "@/components/SectionStatus";
import { EmptyResult } from "@/components/StatusMessage";
import { queryView } from "@/lib/query-state";
import { useCart } from "../hooks/useCart";
import { CartLineItem } from "./CartLineItem";

/**
 * The cart. At most 50 lines (the API's limit), so a ScrollView, not a
 * FlashList. The subtotal is the cart's hint; shipping, the voucher and
 * the total are computed by the API at checkout.
 */
export function CartView() {
  const query = useCart();
  const view = queryView(query);
  const cart = query.data;

  if (view !== "ready" || cart === undefined) {
    return (
      <View className="flex-1 items-center justify-center">
        <SectionStatus
          view={view === "ready" ? "loading" : view}
          what="keranjang"
          error={query.error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      </View>
    );
  }
  if (cart.lines.length === 0) {
    return (
      <View className="flex-1 items-center justify-center">
        <EmptyResult
          title="Keranjang masih kosong"
          hint="Barang yang Anda tambahkan akan muncul di sini."
          action={{
            label: "Lihat produk",
            onPress: () => {
              router.navigate("/");
            },
          }}
        />
      </View>
    );
  }
  const blocked = cart.lines.some((line) => line.problem !== null);
  return (
    <ScrollView
      className="bg-background dark:bg-background-dark"
      contentContainerClassName="gap-3 p-4"
    >
      {cart.lines.map((line) => (
        <CartLineItem key={line.variant_id} line={line} />
      ))}
      <View className="gap-1 pt-2">
        <Text className="text-right font-sans text-lg font-bold text-foreground dark:text-foreground-dark">
          Subtotal {formatRupiah(cart.subtotal)}
        </Text>
        <Text className="text-right font-sans text-sm text-muted-foreground dark:text-muted-foreground-dark">
          Ongkos kirim dan voucher dihitung saat checkout.
        </Text>
      </View>
      {blocked && (
        <Text className="font-sans text-sm text-destructive dark:text-destructive-dark">
          Perbaiki barang yang bertanda dulu.
        </Text>
      )}
      <Button
        label="Lanjut ke checkout"
        disabled={blocked}
        accessibilityHint={
          blocked ? "Perbaiki barang yang bertanda dulu." : undefined
        }
        onPress={() => {
          // A guest lands on the login screen first, and comes back here
          // with this cart merged into their own.
          router.push("/checkout");
        }}
      />
    </ScrollView>
  );
}
