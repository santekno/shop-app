import { paymentOutcome, POLL_LIMIT_MS, pollDelay } from "@goshop/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { orderQuery } from "../api/queries";

/**
 * An order, asked for again while it waits for its payment: every 2
 * seconds at first, then slower, for 15 minutes at most (the website's
 * schedule, packages/shared).
 *
 * In the background it stops by itself. TanStack Query does not poll while
 * the app is not focused, and "focused" is AppState here
 * (src/lib/query-client.ts). Coming back, from the GoPay app for example,
 * asks at once, because staleTime is 0.
 */
export const useOrderPolling = (userId: string, orderId: string) => {
  const client = useQueryClient();
  const options = orderQuery(userId, orderId);
  const answers = () =>
    client.getQueryState(options.queryKey)?.dataUpdateCount ?? 0;
  // The cache entry outlives the screen, so the schedule counts from the
  // answers it had when this round began.
  const [round, setRound] = useState(() => ({
    start: Date.now(),
    answers: answers(),
  }));
  const query = useQuery({
    ...options,
    staleTime: 0,
    refetchInterval: ({ state }) => {
      if (state.data === undefined) return false;
      if (paymentOutcome(state.data) !== "pending") return false;
      if (state.dataUpdatedAt - round.start > POLL_LIMIT_MS) return false;
      return pollDelay(state.dataUpdateCount - round.answers);
    },
  });
  const pending =
    query.data !== undefined && paymentOutcome(query.data) === "pending";
  return {
    query,
    pending,
    /** The 15 minutes are over and the order still waits. */
    stopped: pending && query.dataUpdatedAt - round.start > POLL_LIMIT_MS,
    /** A new round, from the fast end again. */
    checkAgain: () => {
      setRound({ start: Date.now(), answers: answers() });
      void query.refetch();
    },
  };
};
