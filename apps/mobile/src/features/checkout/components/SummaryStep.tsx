import {
  checkoutErrorMessage,
  checkoutProblems,
  formatRupiah,
  isApiError,
} from "@goshop/shared";
import type {
  CartLine,
  CheckoutPreview,
  CheckoutPreviewRequest,
} from "@goshop/shared";
import type { UseQueryResult } from "@tanstack/react-query";
import { View } from "react-native";

import { AmountRow } from "@/components/AmountRow";
import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { EmptyState, LoadingState } from "@/components/StatusMessage";
import { queryView } from "@/lib/query-state";
import { CheckoutProblems } from "./CheckoutProblems";
import { VoucherForm } from "./VoucherForm";

interface SummaryStepProps {
  userId: string;
  cartSignature: string;
  lines: readonly CartLine[];
  /** The buyer's choice without the voucher. */
  choice: CheckoutPreviewRequest;
  voucherCode: string | null;
  onVoucherChange: (code: string | null) => void;
  preview: UseQueryResult<CheckoutPreview>;
}

/**
 * What the order costs, exactly as the API computed it. There is no
 * arithmetic here: a total added up on the phone could differ from the one
 * charged. While a new preview loads, the last numbers stay, dimmed.
 */
export function SummaryStep({
  userId,
  cartSignature,
  lines,
  choice,
  voucherCode,
  onVoucherChange,
  preview,
}: SummaryStepProps) {
  const view = queryView(preview);
  if (view === "loading") return <LoadingState label="Menghitung total…" />;
  if (view === "offline") {
    return <EmptyState message="Tidak ada koneksi internet." />;
  }
  const failed = preview.status === "error" && !preview.isFetching;
  if (failed) {
    const problems = checkoutProblems(preview.error);
    if (problems !== null) {
      return <CheckoutProblems problems={problems} lines={lines} />;
    }
    return (
      <>
        <FormAlert message={checkoutErrorMessage(preview.error)} />
        {isApiError(preview.error, "VOUCHER_NOT_APPLICABLE") ? (
          // A voucher in use that stopped applying: the cart changed
          // under it, or its quota ran out.
          <Button
            variant="outline"
            label="Hapus voucher"
            onPress={() => {
              onVoucherChange(null);
            }}
          />
        ) : (
          <Button
            variant="outline"
            label="Coba lagi"
            onPress={() => {
              void preview.refetch();
            }}
          />
        )}
      </>
    );
  }
  if (preview.data === undefined) return null;
  const { totals, shipping, voucher } = preview.data;
  return (
    <>
      <View
        className={`gap-2 ${preview.isPlaceholderData || preview.isFetching ? "opacity-60" : ""}`}
      >
        {preview.data.lines.map((line) => (
          <AmountRow
            key={line.variant_id}
            label={`${line.product_name} (${line.variant_name}) × ${String(line.quantity)}`}
            value={formatRupiah(line.line_total)}
          />
        ))}
        <AmountRow label="Subtotal" value={formatRupiah(totals.subtotal)} />
        {voucher !== null && voucher !== undefined && (
          <AmountRow
            label={`Diskon ${voucher.code}`}
            value={`−${formatRupiah(totals.discount)}`}
          />
        )}
        <AmountRow
          label="Ongkos kirim"
          value={
            shipping === null || shipping === undefined
              ? "Pilih kurir"
              : formatRupiah(totals.shipping_fee)
          }
        />
        <AmountRow label="Total" value={formatRupiah(totals.total)} strong />
      </View>
      <VoucherForm
        userId={userId}
        cartSignature={cartSignature}
        choice={choice}
        applied={
          voucherCode === null
            ? null
            : { code: voucherCode, discount: totals.discount }
        }
        onApply={onVoucherChange}
        onRemove={() => {
          onVoucherChange(null);
        }}
      />
    </>
  );
}
