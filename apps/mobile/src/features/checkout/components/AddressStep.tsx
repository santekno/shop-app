import type { Address } from "@goshop/shared";
import { useState } from "react";
import { Text, View } from "react-native";

import { Button } from "@/components/Button";
import { RadioOption } from "@/components/RadioOption";
import { AddressForm } from "./AddressForm";

interface AddressStepProps {
  userId: string;
  addresses: Address[];
  selectedId: string | null;
  onSelect: (addressId: string) => void;
}

/** One saved address, written out: "Rumah" alone does not say which house. */
export function AddressLines({ address }: { address: Address }) {
  return (
    <>
      <Text className="font-sans text-base font-semibold text-foreground dark:text-foreground-dark">
        {address.label}
        {address.is_default && " (utama)"}
      </Text>
      <Text className="font-sans text-sm text-foreground dark:text-foreground-dark">
        {address.recipient_name} · {address.phone}
      </Text>
      <Text className="font-sans text-sm text-muted-foreground dark:text-muted-foreground-dark">
        {address.street}, {address.city}, {address.province}{" "}
        {address.postal_code}
      </Text>
    </>
  );
}

/** Where the order goes: pick a saved address, or add one and use it. */
export function AddressStep({
  userId,
  addresses,
  selectedId,
  onSelect,
}: AddressStepProps) {
  const [adding, setAdding] = useState(false);
  const none = addresses.length === 0;
  if (adding || none) {
    return (
      <AddressForm
        userId={userId}
        first={none}
        onCreated={(address) => {
          onSelect(address.id);
          setAdding(false);
        }}
        onCancel={
          none
            ? undefined
            : () => {
                setAdding(false);
              }
        }
      />
    );
  }
  return (
    <>
      <View accessibilityRole="radiogroup" className="gap-2">
        {addresses.map((address) => (
          <RadioOption
            key={address.id}
            selected={address.id === selectedId}
            accessibilityLabel={`${address.label}, ${address.recipient_name}, ${address.street}, ${address.city}`}
            onPress={() => {
              onSelect(address.id);
            }}
          >
            <AddressLines address={address} />
          </RadioOption>
        ))}
      </View>
      <Button
        variant="outline"
        label="Tambah alamat baru"
        onPress={() => {
          setAdding(true);
        }}
      />
    </>
  );
}
