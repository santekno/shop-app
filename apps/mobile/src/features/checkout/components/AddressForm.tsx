import { zodResolver } from "@hookform/resolvers/zod";
import { addressSchema, errorMessage, isApiError } from "@goshop/shared";
import type { Address, AddressCreate, AddressInput } from "@goshop/shared";
import { useForm } from "react-hook-form";
import { Text, View } from "react-native";

import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { FormTextField } from "@/components/FormTextField";
import { setApiFieldErrors } from "@/lib/form-errors";
import { useCreateAddress } from "../hooks/useCreateAddress";

const FIELDS = [
  "label",
  "recipient_name",
  "phone",
  "street",
  "city",
  "province",
  "postal_code",
] as const;

interface AddressFormProps {
  userId: string;
  /** The buyer's first address becomes the default one. */
  first: boolean;
  onCreated: (address: Address) => void;
  onCancel?: () => void;
}

/**
 * A new delivery address. The rules are `addressSchema` from
 * @goshop/shared; it also cleans the phone number, so what is sent is the
 * schema's output. `autoComplete` and `keyboardType` are what a phone
 * turns into suggestions and the right keyboard.
 */
export function AddressForm({
  userId,
  first,
  onCreated,
  onCancel,
}: AddressFormProps) {
  const create = useCreateAddress(userId);
  const { control, handleSubmit, setError, formState } = useForm<
    AddressInput,
    unknown,
    AddressCreate
  >({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      label: first ? "Rumah" : "",
      recipient_name: "",
      phone: "",
      street: "",
      city: "",
      province: "",
      postal_code: "",
      is_default: first,
    },
  });
  const submit = handleSubmit((address) => {
    create.mutate(address, {
      onSuccess: onCreated,
      onError: (error) => {
        if (setApiFieldErrors(error, setError, FIELDS)) return;
        setError("root.server", {
          message: isApiError(error, "ADDRESS_LIMIT_REACHED")
            ? "Anda sudah menyimpan 20 alamat, batas maksimal."
            : errorMessage(error),
        });
      },
    });
  });
  const problem = formState.errors.root?.server?.message;

  return (
    <View className="gap-4">
      <Text
        accessibilityRole="header"
        className="font-sans text-base font-semibold text-foreground dark:text-foreground-dark"
      >
        Alamat baru
      </Text>
      <FormTextField
        control={control}
        name="label"
        label="Nama alamat"
        hint="Misalnya Rumah atau Kantor."
      />
      <FormTextField
        control={control}
        name="recipient_name"
        label="Nama penerima"
        autoComplete="name"
      />
      <FormTextField
        control={control}
        name="phone"
        label="Nomor telepon"
        autoComplete="tel"
        keyboardType="phone-pad"
      />
      <FormTextField
        control={control}
        name="street"
        label="Alamat lengkap"
        hint="Nama jalan, nomor rumah, RT/RW, kelurahan dan kecamatan."
        autoComplete="street-address"
        multiline
      />
      <FormTextField
        control={control}
        name="city"
        label="Kota atau kabupaten"
        autoComplete="postal-address-locality"
      />
      <FormTextField
        control={control}
        name="province"
        label="Provinsi"
        autoComplete="postal-address-region"
      />
      <FormTextField
        control={control}
        name="postal_code"
        label="Kode pos"
        autoComplete="postal-code"
        keyboardType="number-pad"
        maxLength={5}
      />
      {problem !== undefined && <FormAlert message={problem} />}
      <Button
        label={create.isPending ? "Menyimpan…" : "Simpan alamat"}
        busy={create.isPending}
        onPress={() => void submit()}
      />
      {onCancel !== undefined && (
        <Button variant="outline" label="Batal" onPress={onCancel} />
      )}
    </View>
  );
}
