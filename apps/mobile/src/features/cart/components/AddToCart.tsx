import { cartErrorMessage } from "@goshop/shared";
import type { ProductVariant } from "@goshop/shared";
import { router } from "expo-router";

import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { announce } from "@/lib/announce";
import { useAddToCart } from "../hooks/useAddToCart";

interface AddToCartProps {
  /** The chosen variant; undefined when none can be bought. */
  variant: ProductVariant | undefined;
}

/** "Tambah ke keranjang" on the product page: one unit per press. */
export function AddToCart({ variant }: AddToCartProps) {
  const add = useAddToCart();
  if (variant === undefined) {
    return <Button label="Stok habis" disabled onPress={() => undefined} />;
  }
  return (
    <>
      {add.isError && <FormAlert message={cartErrorMessage(add.error)} />}
      <Button
        label={add.isPending ? "Menambahkan…" : "Tambah ke keranjang"}
        busy={add.isPending}
        onPress={() => {
          add.mutate(
            {
              item: { variant_id: variant.id, quantity: 1 },
              unitPrice: variant.price,
            },
            {
              onSuccess: () => {
                announce("Ditambahkan ke keranjang");
              },
            },
          );
        }}
      />
      {add.isSuccess && (
        <Button
          variant="outline"
          label="Lihat keranjang"
          onPress={() => {
            router.navigate("/keranjang");
          }}
        />
      )}
    </>
  );
}
