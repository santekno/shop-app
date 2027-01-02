import {
  checkoutErrorMessage,
  formatEtd,
  formatRupiah,
  isApiError,
  sameService,
} from "@goshop/shared";
import type {
  ShippingChoice,
  ShippingQuote,
  ShippingQuotes,
} from "@goshop/shared";
import type { UseQueryResult } from "@tanstack/react-query";
import { Text, View } from "react-native";

import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { RadioOption } from "@/components/RadioOption";
import { EmptyState, LoadingState } from "@/components/StatusMessage";
import { queryView } from "@/lib/query-state";

interface CourierStepProps {
  hasAddress: boolean;
  quotes: UseQueryResult<ShippingQuotes>;
  selected: ShippingChoice | null;
  onSelect: (quote: ShippingQuote) => void;
}

/**
 * Which courier. SHIPPING_UNAVAILABLE (nobody serves this postal code) and
 * UPSTREAM_UNAVAILABLE (the rates service did not answer) look alike; only
 * the second gets "Coba lagi".
 */
export function CourierStep({
  hasAddress,
  quotes,
  selected,
  onSelect,
}: CourierStepProps) {
  if (!hasAddress) {
    return <EmptyState message="Pilih atau tambahkan alamat dulu." />;
  }
  const view = queryView(quotes);
  if (view === "offline") {
    return <EmptyState message="Tidak ada koneksi internet." />;
  }
  if (view === "loading") {
    return <LoadingState label="Menghitung ongkos kirim…" />;
  }
  if (view === "error") {
    const final = isApiError(
      quotes.error,
      "SHIPPING_UNAVAILABLE",
      "CART_EMPTY",
      "VALIDATION_FAILED",
    );
    return (
      <>
        <FormAlert message={checkoutErrorMessage(quotes.error)} />
        {!final && (
          <Button
            variant="outline"
            label="Coba lagi"
            onPress={() => {
              void quotes.refetch();
            }}
          />
        )}
      </>
    );
  }
  return (
    <View accessibilityRole="radiogroup" className="gap-2">
      {(quotes.data?.quotes ?? []).map((quote) => {
        const name = `${quote.courier_name} ${quote.service_name}`;
        const price = formatRupiah(quote.price);
        const etd = formatEtd(quote.etd);
        return (
          <RadioOption
            key={`${quote.courier}:${quote.service}`}
            selected={selected !== null && sameService(selected, quote)}
            accessibilityLabel={`${name}, ${price}, estimasi ${etd}`}
            onPress={() => {
              onSelect(quote);
            }}
          >
            <Text className="font-sans text-base font-semibold text-foreground dark:text-foreground-dark">
              {name} · {price}
            </Text>
            <Text className="font-sans text-sm text-muted-foreground dark:text-muted-foreground-dark">
              Estimasi {etd}
            </Text>
          </RadioOption>
        );
      })}
    </View>
  );
}
