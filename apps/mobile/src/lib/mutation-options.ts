/**
 * For an action the buyer is waiting on: logging in, adding to the cart,
 * placing an order.
 *
 * TanStack Query's default `networkMode` "online" pauses a mutation while
 * the phone has no network and sends it when the network is back. That
 * suits a heart (Bab 14): the guess is on screen and the buyer has moved
 * on. Here the buyer is looking at a button that says "Memproses…", and an
 * order sent twenty minutes later, from a pocket, is not what they asked
 * for. "always" sends at once; without a network it fails at once, with a
 * sentence, and the buyer decides.
 */
export const ANSWER_NOW = { networkMode: "always" } as const;
