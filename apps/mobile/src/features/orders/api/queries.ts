import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import {
  ApiError,
  getOrder,
  isMidtransUrl,
  listOrders,
  payOrder,
} from "@goshop/shared";
import type { PaymentSession } from "@goshop/shared";

import { authApi } from "@/features/auth/session";
import { queryKeys } from "@/lib/query-keys";

export const orderQuery = (userId: string, orderId: string) =>
  queryOptions({
    queryKey: queryKeys.account.order(userId, orderId),
    queryFn: ({ signal }) => getOrder(authApi, orderId, { signal }),
  });

export const ORDERS_PAGE_SIZE = 10;

/**
 * The order history, newest first, page by page. `staleTime: 0`: an order
 * paid a moment ago must not still say "Menunggu pembayaran" here.
 */
export const ordersQuery = (userId: string) =>
  infiniteQueryOptions({
    queryKey: queryKeys.account.orderList(userId),
    queryFn: ({ pageParam, signal }) =>
      listOrders(
        authApi,
        { cursor: pageParam, limit: ORDERS_PAGE_SIZE },
        { signal },
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.page.next_cursor,
    staleTime: 0,
  });

/**
 * Starts paying an order, or picks up the payment that is open: POST
 * /v1/orders/{id}/pay is idempotent per order, which is what makes it safe
 * as a query. Asked every time the payment page opens, and never behind
 * the buyer's back: coming back from the GoPay app refocuses this app, and
 * a refetch then could reload the page they are paying on.
 *
 * The URL goes into a WebView, so it must be Midtrans'. It comes from our
 * own API; the check means a bug there can never show a buyer a stranger's
 * page under GoShop's header.
 */
export const paymentQuery = (userId: string, orderId: string) =>
  queryOptions({
    queryKey: queryKeys.account.payment(userId, orderId),
    queryFn: async ({ signal }): Promise<PaymentSession> => {
      const payment = await payOrder(authApi, orderId, { signal });
      if (
        payment.provider === "midtrans" &&
        !isMidtransUrl(payment.redirect_url)
      ) {
        throw new ApiError({
          status: 200,
          code: "INVALID_RESPONSE",
          message: "the payment redirect_url is not a Midtrans HTTPS page",
        });
      }
      return payment;
    },
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
