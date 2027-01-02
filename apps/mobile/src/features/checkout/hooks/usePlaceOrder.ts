import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isApiError, placeOrder } from "@goshop/shared";
import type { CheckoutRequest, Order } from "@goshop/shared";
import { randomUUID } from "expo-crypto";
import { useRef, useState } from "react";

import { authApi } from "@/features/auth/session";
import { failureKind } from "@/lib/failure";
import { ANSWER_NOW } from "@/lib/mutation-options";
import { queryKeys } from "@/lib/query-keys";

/** Longer than the API's own limit (15 s): checkout asks the courier. */
const CHECKOUT_TIMEOUT_MS = 20_000;

/** Attempts after the first, when no answer came back. */
const RETRIES = 2;

interface Attempt {
  body: CheckoutRequest;
  key: string;
}

/** The body in a fixed field order: the same choice is the same text. */
const fingerprint = (body: CheckoutRequest): string =>
  JSON.stringify([
    body.address_id,
    body.courier,
    body.service,
    body.voucher_code ?? null,
  ]);

/**
 * Places the order (POST /v1/checkout) so that a bad connection can never
 * make two.
 *
 * The phone sends an Idempotency-Key, a UUID made at the first press. Every
 * repeat of that attempt carries the same key: our own retries, the auth
 * client's after a refreshed token, and the buyer pressing again. If the
 * first request did create the order and only its answer was lost, the
 * repeat gets that order back. Another address, courier or voucher is
 * another attempt with another key (the API refuses a key reused for a
 * different body).
 *
 * expo-crypto makes the UUID: Hermes, React Native and Expo's runtime have
 * no global `crypto`, which the website uses.
 *
 * `unresolved` is the honest state after all repeats: no answer, so the
 * order may exist. The screen then offers `askAgain`, which sends the same
 * attempt, and hides everything that would start a new one.
 */
export const usePlaceOrder = (userId: string) => {
  const client = useQueryClient();
  const attempt = useRef<Attempt | null>(null);
  // State of its own, not derived from mutation.isError: that turns false
  // the moment the buyer asks again, and the screen would fall back to the
  // checkout form, whose cart is already empty if the order exists.
  const [unresolved, setUnresolved] = useState(false);

  const mutation = useMutation({
    ...ANSWER_NOW,
    mutationFn: ({ body, key }: Attempt): Promise<Order> =>
      placeOrder(authApi, body, {
        idempotencyKey: key,
        timeoutMs: CHECKOUT_TIMEOUT_MS,
      }),
    retry: (failures, error) =>
      failures < RETRIES && failureKind(error, true) === "no-answer",
    retryDelay: (failures) => 1_000 * 2 ** failures,
    onSuccess: (order) => {
      attempt.current = null;
      setUnresolved(false);
      // The payment screen reads it without a request.
      client.setQueryData(queryKeys.account.order(userId, order.id), order);
      void client.invalidateQueries({ queryKey: queryKeys.cart.all });
      void client.invalidateQueries({
        queryKey: queryKeys.account.orderList(userId),
      });
      client.removeQueries({ queryKey: queryKeys.account.previews(userId) });
    },
    onError: (error) => {
      // A clear "no" to the repeat settles it as well as an order does.
      setUnresolved(failureKind(error, true) === "no-answer");
      if (isApiError(error, "CHECKOUT_PROBLEMS", "CART_CHANGED")) {
        void client.invalidateQueries({ queryKey: queryKeys.cart.all });
        void client.invalidateQueries({
          queryKey: queryKeys.account.previews(userId),
        });
      }
      if (isApiError(error, "VALIDATION_FAILED", "SHIPPING_UNAVAILABLE")) {
        void client.invalidateQueries({
          queryKey: queryKeys.account.user(userId),
        });
      }
    },
  });

  type Options = Parameters<typeof mutation.mutate>[1];
  const place = (body: CheckoutRequest, options?: Options) => {
    if (
      attempt.current === null ||
      fingerprint(attempt.current.body) !== fingerprint(body)
    ) {
      attempt.current = { body, key: randomUUID() };
    }
    mutation.mutate(attempt.current, options);
  };

  return {
    place,
    /** Sends the last attempt once more, unchanged. */
    askAgain: (options?: Options) => {
      if (mutation.variables !== undefined) {
        mutation.mutate(mutation.variables, options);
      }
    },
    isPending: mutation.isPending,
    error: mutation.error,
    order: mutation.data,
    unresolved,
  };
};
