// What kind of failure a request had, as far as the buyer's next step is
// concerned (artikel 13). On a phone "it did not work" is four different
// situations, and "Coba lagi" is right advice for only some of them.
import { isApiError } from "@goshop/shared";

/**
 * - `offline`: the phone has no network; nothing was sent. Wait for it.
 * - `no-answer`: sent, perhaps, and nothing came back: a timeout, a
 *   connection that dropped, a gateway that gave up. The server may have
 *   done the work. The one case where "failed" would be a lie.
 * - `server`: the API answered that it has a problem (5xx). Try later.
 * - `refused`: the API understood and said no (4xx). Trying the same thing
 *   again gets the same answer; something has to change first.
 */
export type FailureKind = "offline" | "no-answer" | "server" | "refused";

export const failureKind = (error: unknown, online: boolean): FailureKind => {
  if (isApiError(error, "NETWORK_ERROR")) {
    return online ? "no-answer" : "offline";
  }
  if (isApiError(error, "CLIENT_TIMEOUT", "IDEMPOTENCY_IN_PROGRESS")) {
    return "no-answer";
  }
  if (!isApiError(error)) return "server";
  // The API's own "the courier's service did not answer" is an answer.
  if (error.code === "UPSTREAM_UNAVAILABLE") return "server";
  if ([502, 503, 504].includes(error.status)) return "no-answer";
  return error.status >= 500 || error.status === 0 || error.status < 300
    ? "server"
    : "refused";
};
