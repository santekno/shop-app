import { zodResolver } from "@hookform/resolvers/zod";
import {
  formatRupiah,
  previewCheckout,
  voucherErrorMessage,
  voucherSchema,
} from "@goshop/shared";
import type { CheckoutPreviewRequest, Money } from "@goshop/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Text } from "react-native";

import { Button } from "@/components/Button";
import { FormTextField } from "@/components/FormTextField";
import { authApi } from "@/features/auth/session";
import { ANSWER_NOW } from "@/lib/mutation-options";
import { queryKeys } from "@/lib/query-keys";

interface VoucherFormProps {
  userId: string;
  cartSignature: string;
  /** The buyer's choice without a voucher. */
  choice: CheckoutPreviewRequest;
  /** The voucher in use and what it takes off, or null. */
  applied: { code: string; discount: Money } | null;
  onApply: (code: string) => void;
  onRemove: () => void;
}

/**
 * Applying a voucher asks the API first, with a preview that carries the
 * code. Only a preview that succeeds makes the code part of the choice, so
 * the total never shows a discount the API refused. That preview goes into
 * the cache under the key checkout asks for next: no second request.
 */
export function VoucherForm({
  userId,
  cartSignature,
  choice,
  applied,
  onApply,
  onRemove,
}: VoucherFormProps) {
  const client = useQueryClient();
  const check = useMutation({
    ...ANSWER_NOW,
    mutationFn: (code: string) =>
      previewCheckout(authApi, { ...choice, voucher_code: code }),
    onSuccess: (preview, code) => {
      client.setQueryData(
        queryKeys.account.preview(userId, cartSignature, {
          ...choice,
          voucher_code: code,
        }),
        preview,
      );
    },
  });
  const { control, handleSubmit, setError, reset } = useForm({
    resolver: zodResolver(voucherSchema),
    defaultValues: { voucher_code: "" },
  });

  if (applied !== null) {
    return (
      <>
        <Text
          accessibilityLiveRegion="polite"
          className="font-sans text-base text-foreground dark:text-foreground-dark"
        >
          Voucher {applied.code} dipakai: hemat {formatRupiah(applied.discount)}
          .
        </Text>
        <Button variant="outline" label="Hapus voucher" onPress={onRemove} />
      </>
    );
  }
  const submit = handleSubmit(({ voucher_code: code }) => {
    check.mutate(code, {
      onSuccess: () => {
        reset();
        onApply(code);
      },
      onError: (error) => {
        setError("voucher_code", { message: voucherErrorMessage(error) });
      },
    });
  });
  return (
    <>
      <FormTextField
        control={control}
        name="voucher_code"
        label="Kode voucher"
        autoCapitalize="characters"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
      />
      <Button
        variant="outline"
        label={check.isPending ? "Memeriksa…" : "Pakai voucher"}
        busy={check.isPending}
        onPress={() => void submit()}
      />
    </>
  );
}
