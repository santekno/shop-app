import { cartLineErrorMessage, formatRupiah } from "@goshop/shared";
import type { CartLine } from "@goshop/shared";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { Icon } from "@/components/Icon";
import type { IconName } from "@/components/Icon";
import { announce } from "@/lib/announce";
import {
  LINE_MAX_QUANTITY,
  useChangeCartLine,
} from "../hooks/useChangeCartLine";

const PROBLEM_TEXT = {
  unavailable: "Sudah tidak dijual",
  insufficient_stock: "Stok tidak cukup",
  price_changed: "Harga berubah",
} as const;

/** One end of the stepper: a 48 dp square with an icon and a full label. */
function StepButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: IconName;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`h-12 w-12 items-center justify-center rounded-md border border-border active:bg-accent dark:border-border-dark dark:active:bg-accent-dark ${disabled ? "opacity-50" : ""}`}
    >
      <Icon name={icon} className="text-foreground dark:text-foreground-dark" />
    </Pressable>
  );
}

/**
 * One line of the cart: the product, the stepper, the line's total, and the
 * one fix for each problem the API reports: accept the new price, lower
 * the quantity to the stock, or (no longer sold) remove the line.
 */
export function CartLineItem({ line }: { line: CartLine }) {
  const { error, isPending, removing, remove, setQuantity, step } =
    useChangeCartLine();
  const name = `${line.product_name}, ${line.variant_name}`;
  // Never below 1: a line whose stock ran out shows its problem instead.
  const max = Math.max(1, Math.min(LINE_MAX_QUANTITY, line.stock));
  const id = line.variant_id;

  return (
    <View className="gap-3 rounded-lg border border-border bg-card p-4 dark:border-border-dark dark:bg-card-dark">
      <View className="flex-row justify-between gap-3">
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={name}
          onPress={() => {
            router.push({
              pathname: "/produk/[slug]",
              params: { slug: line.product_slug },
            });
          }}
          className="flex-1 gap-0.5"
        >
          <Text className="font-sans text-base font-semibold text-primary dark:text-primary-dark">
            {line.product_name}
          </Text>
          <Text className="font-sans text-sm text-muted-foreground dark:text-muted-foreground-dark">
            {line.variant_name} · {formatRupiah(line.unit_price)}
          </Text>
        </Pressable>
        <Text className="font-sans text-base font-bold text-foreground dark:text-foreground-dark">
          {formatRupiah(line.line_total)}
        </Text>
      </View>
      {line.problem !== null && (
        <View className="gap-2">
          <Text className="font-sans text-sm font-semibold text-destructive dark:text-destructive-dark">
            {PROBLEM_TEXT[line.problem]}
            {line.problem === "price_changed" &&
              ` (sebelumnya ${formatRupiah(line.price_when_added)})`}
          </Text>
          {line.problem === "price_changed" && (
            <Button
              variant="outline"
              label="Pakai harga baru"
              accessibilityLabel={`Pakai harga baru untuk ${name}`}
              disabled={isPending}
              onPress={() => {
                setQuantity(id, line.quantity);
              }}
            />
          )}
          {line.problem === "insufficient_stock" && line.stock > 0 && (
            <Button
              variant="outline"
              label={`Ubah jadi ${String(max)}`}
              accessibilityLabel={`Ubah jumlah ${name} jadi ${String(max)}`}
              disabled={isPending}
              onPress={() => {
                setQuantity(id, max);
              }}
            />
          )}
        </View>
      )}
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <StepButton
            icon="kurang"
            label={`Kurangi jumlah ${name}`}
            disabled={removing || line.quantity <= 1}
            onPress={() => {
              step(id, -1);
            }}
          />
          <Text
            accessibilityLabel={`Jumlah ${String(line.quantity)}`}
            accessibilityLiveRegion="polite"
            className="min-w-8 text-center font-sans text-base font-semibold text-foreground dark:text-foreground-dark"
          >
            {line.quantity}
          </Text>
          <StepButton
            icon="tambah"
            label={`Tambah jumlah ${name}`}
            disabled={removing || line.quantity >= max}
            onPress={() => {
              step(id, 1);
            }}
          />
        </View>
        <Button
          variant="outline"
          label={removing ? "Menghapus…" : "Hapus"}
          accessibilityLabel={`Hapus ${name}`}
          disabled={isPending}
          onPress={() => {
            remove(id, {
              onSuccess: () => {
                announce(`${name} dihapus dari keranjang`);
              },
            });
          }}
        />
      </View>
      {error !== null && <FormAlert message={cartLineErrorMessage(error)} />}
    </View>
  );
}
