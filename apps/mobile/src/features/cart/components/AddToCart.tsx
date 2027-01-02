import { cartErrorMessage } from "@goshop/shared";
import type { ProductVariant } from "@goshop/shared";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { announce } from "@/lib/announce";
import { useAddToCart } from "../hooks/useAddToCart";

interface AddToCartProps {
  /** The chosen variant; undefined when none can be bought. */
  variant: ProductVariant | undefined;
}

/**
 * "Tambah ke keranjang" on the product page: one unit per press.
 *
 * After the first one the button makes room for "Lihat keranjang" beside
 * it, not under it: on a phone the button sits at the bottom edge, and a
 * second button below it was off the screen, so a press seemed to do
 * nothing (found on the emulator).
 */
export function AddToCart({ variant }: AddToCartProps) {
  const add = useAddToCart();
  const [added, setAdded] = useState(false);
  if (variant === undefined) {
    return <Button label="Stok habis" disabled onPress={() => undefined} />;
  }
  return (
    <>
      {add.isError && <FormAlert message={cartErrorMessage(add.error)} />}
      <View className="flex-row gap-3">
        {added && (
          <Button
            variant="outline"
            className="flex-1"
            label="Lihat keranjang"
            onPress={() => {
              router.navigate("/keranjang");
            }}
          />
        )}
        <Button
          className="flex-1"
          label={
            add.isPending
              ? "Menambahkan…"
              : added
                ? "Tambah lagi"
                : "Tambah ke keranjang"
          }
          busy={add.isPending}
          onPress={() => {
            add.mutate(
              {
                item: { variant_id: variant.id, quantity: 1 },
                unitPrice: variant.price,
              },
              {
                onSuccess: () => {
                  setAdded(true);
                  announce("Ditambahkan ke keranjang");
                },
              },
            );
          }}
        />
      </View>
    </>
  );
}
