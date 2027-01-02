import {
  checkoutErrorMessage,
  checkoutProblems,
  chosenAddressId,
  isApiError,
  validShippingChoice,
} from "@goshop/shared";
import type {
  CheckoutPreviewRequest,
  CheckoutRequest,
  Order,
  ShippingChoice,
} from "@goshop/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { Button } from "@/components/Button";
import { FormAlert } from "@/components/FormAlert";
import { Panel } from "@/components/Panel";
import { ScreenScroll } from "@/components/ScreenScroll";
import { SectionStatus } from "@/components/SectionStatus";
import { EmptyResult, LoadingState } from "@/components/StatusMessage";
import { useCart } from "@/features/cart/hooks/useCart";
import { confirmPayment } from "@/features/confirm/confirm-payment";
import { useIsOnline } from "@/features/connection/useIsOnline";
import { openPayment } from "@/features/orders/open-payment";
import { queryView } from "@/lib/query-state";
import {
  addressesQuery,
  cartSignature,
  previewQuery,
  shippingQuotesQuery,
} from "../api/queries";
import { usePlaceOrder } from "../hooks/usePlaceOrder";
import { AddressStep } from "./AddressStep";
import { CheckoutProblems } from "./CheckoutProblems";
import { CourierStep } from "./CourierStep";
import { SummaryStep } from "./SummaryStep";
import { UnresolvedOrder } from "./UnresolvedOrder";

/**
 * Checkout on one scrolling screen: where to, with whom, what it costs.
 *
 * The state is only what the buyer picked. The address in use, the courier
 * that still counts and the request body are derived from those picks and
 * the API's lists on every render, with the same functions as the website
 * (chosenAddressId, validShippingChoice): no effect that "selects the
 * default", and no moment where two of them disagree.
 */
export function CheckoutView({ userId }: { userId: string }) {
  const online = useIsOnline();
  const cart = useCart();
  const [pickedAddress, setPickedAddress] = useState<string | null>(null);
  const [pickedShipping, setPickedShipping] = useState<ShippingChoice | null>(
    null,
  );
  const [voucherCode, setVoucherCode] = useState<string | null>(null);
  const order = usePlaceOrder(userId);

  const addresses = useQuery(addressesQuery(userId));
  const addressId = chosenAddressId(addresses.data, pickedAddress);
  const quotes = useQuery({
    ...shippingQuotesQuery(userId, addressId ?? ""),
    enabled: addressId !== null,
  });
  const shipping = validShippingChoice(
    pickedShipping,
    addressId,
    quotes.data?.quotes,
  );

  const lines = cart.data?.lines ?? [];
  const choice: CheckoutPreviewRequest = {
    ...(addressId === null ? {} : { address_id: addressId }),
    ...(shipping === null
      ? {}
      : { courier: shipping.courier, service: shipping.service }),
  };
  const signature = cartSignature(cart.data);
  const preview = useQuery({
    ...previewQuery(
      userId,
      signature,
      voucherCode === null ? choice : { ...choice, voucher_code: voucherCode },
    ),
    // Not before the addresses have answered, or the first preview is
    // priced without the default address and asked again at once.
    enabled:
      lines.length > 0 &&
      addresses.status !== "pending" &&
      order.order === undefined &&
      !order.unresolved,
    placeholderData: keepPreviousData,
  });

  const openOrder = (placed: Order) => {
    openPayment(placed.id, { replace: true });
  };

  if (order.order !== undefined) {
    // Ordered: the cart is empty now, and "keranjang kosong" would be the
    // wrong thing to read while the payment opens.
    return (
      <View className="flex-1 items-center justify-center">
        <LoadingState label="Pesanan sudah dibuat. Membuka pembayaran…" />
      </View>
    );
  }
  if (order.unresolved) {
    return (
      <UnresolvedOrder
        busy={order.isPending}
        onAskAgain={() => {
          order.askAgain({ onSuccess: openOrder });
        }}
      />
    );
  }
  const cartView = queryView(cart);
  if (cartView !== "ready") {
    return (
      <View className="flex-1 items-center justify-center">
        <SectionStatus
          view={cartView}
          what="keranjang"
          error={cart.error}
          onRetry={() => {
            void cart.refetch();
          }}
        />
      </View>
    );
  }
  if (lines.length === 0) {
    return (
      <View className="flex-1 items-center justify-center">
        <EmptyResult
          title="Keranjang masih kosong"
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

  const body: CheckoutRequest | null =
    addressId === null || shipping === null
      ? null
      : {
          address_id: addressId,
          courier: shipping.courier,
          service: shipping.service,
          ...(voucherCode === null ? {} : { voucher_code: voucherCode }),
        };
  const blockedBy = !online
    ? "Tidak ada koneksi internet."
    : body === null
      ? "Pilih alamat dan kurir dulu."
      : preview.status !== "success" || preview.isPlaceholderData
        ? "Tunggu sampai total selesai dihitung."
        : null;
  const problems = checkoutProblems(order.error);

  const onPlace = async () => {
    if (body === null || !(await confirmPayment())) return;
    order.place(body, { onSuccess: openOrder });
  };
  const addressView = queryView(addresses);

  return (
    <ScreenScroll>
      <Panel title="1. Alamat pengiriman">
        {addresses.data === undefined ? (
          <SectionStatus
            view={addressView === "ready" ? "loading" : addressView}
            what="alamat"
            error={addresses.error}
            onRetry={() => {
              void addresses.refetch();
            }}
          />
        ) : (
          <AddressStep
            userId={userId}
            addresses={addresses.data}
            selectedId={addressId}
            onSelect={setPickedAddress}
          />
        )}
      </Panel>
      <Panel title="2. Kurir">
        <CourierStep
          hasAddress={addressId !== null}
          quotes={quotes}
          selected={shipping}
          onSelect={(quote) => {
            if (addressId === null) return;
            setPickedShipping({
              addressId,
              courier: quote.courier,
              service: quote.service,
            });
          }}
        />
      </Panel>
      <Panel title="3. Ringkasan">
        <SummaryStep
          userId={userId}
          cartSignature={signature}
          lines={lines}
          choice={choice}
          voucherCode={voucherCode}
          onVoucherChange={setVoucherCode}
          preview={preview}
        />
      </Panel>
      {problems !== null && (
        <CheckoutProblems problems={problems} lines={lines} />
      )}
      {order.error !== null && problems === null && (
        <FormAlert message={checkoutErrorMessage(order.error)} />
      )}
      {isApiError(order.error, "TOO_MANY_PENDING_ORDERS") && (
        <Button
          variant="outline"
          label="Lihat pesanan yang belum dibayar"
          onPress={() => {
            router.push("/pesanan");
          }}
        />
      )}
      {blockedBy !== null && (
        <Text className="font-sans text-sm text-muted-foreground dark:text-muted-foreground-dark">
          {blockedBy}
        </Text>
      )}
      <Button
        label={order.isPending ? "Memproses pesanan…" : "Buat pesanan & bayar"}
        disabled={blockedBy !== null}
        busy={order.isPending}
        accessibilityHint={blockedBy ?? undefined}
        onPress={() => void onPlace()}
      />
    </ScreenScroll>
  );
}
