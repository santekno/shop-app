import { formatRupiah } from "@goshop/shared";
import type { CartLine, CheckoutProblem } from "@goshop/shared";
import { router } from "expo-router";
import { Text, View } from "react-native";

import { Button } from "@/components/Button";

const describe = (problem: CheckoutProblem): string => {
  switch (problem.problem) {
    case "unavailable":
      return "sudah tidak dijual.";
    case "insufficient_stock":
      return problem.available === 0
        ? "stoknya habis."
        : `stok tersisa ${String(problem.available)}, Anda memesan ${String(problem.quantity)}.`;
    case "price_changed":
      return `harganya berubah dari ${formatRupiah(problem.price_when_added)} menjadi ${formatRupiah(problem.unit_price)}.`;
  }
};

/** The lines checkout refuses, and the way to the screen that fixes them. */
export function CheckoutProblems({
  problems,
  lines,
}: {
  problems: CheckoutProblem[];
  /** The cart's lines: a problem names the variant, not the product. */
  lines: readonly CartLine[];
}) {
  return (
    <View accessibilityLiveRegion="polite" className="gap-2">
      {problems.map((problem) => {
        const line = lines.find((l) => l.variant_id === problem.variant_id);
        const name =
          line === undefined
            ? problem.sku
            : `${line.product_name} (${line.variant_name})`;
        return (
          <Text
            key={problem.variant_id}
            className="font-sans text-base text-destructive dark:text-destructive-dark"
          >
            {name}: {describe(problem)}
          </Text>
        );
      })}
      <Button
        variant="outline"
        label="Perbaiki di keranjang"
        onPress={() => {
          router.navigate("/keranjang");
        }}
      />
    </View>
  );
}
