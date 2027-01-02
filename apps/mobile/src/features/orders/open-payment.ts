import { router } from "expo-router";

/**
 * Opens Midtrans' page for an order with its payment screen underneath, so
 * closing the page, by any means, lands on the screen that asks the API
 * whether the order is paid. `replace` drops the screen it is called from
 * (checkout, whose cart is empty now).
 */
export const openPayment = (
  orderId: string,
  { replace = false }: { replace?: boolean } = {},
): void => {
  const params = { id: orderId };
  const status = { pathname: "/pesanan/[id]/pembayaran", params } as const;
  if (replace) router.replace(status);
  else router.navigate(status);
  router.push({ pathname: "/pesanan/[id]/bayar", params });
};
