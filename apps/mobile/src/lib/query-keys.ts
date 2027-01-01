// Every TanStack Query key of the app, in one place. A key is an array
// compared by value, and a prefix matches every longer key: invalidating
// ["products"] reaches the catalog lists, the featured row and every
// product detail at once, while ["products", "list"] reaches only the
// lists. Writing keys by hand at each call site is how two screens end up
// caching the same data twice, or one forgets to refresh with the other.
//
// A factory, not constants: a key with a parameter is a function of it, so
// the parameter cannot be forgotten and its position cannot differ between
// two screens. `as const` keeps each key a tuple, which queryOptions carries
// on to the data type.
import type { CheckoutPreviewRequest, ListProductsQuery } from "@goshop/shared";

/** What narrows the catalog list: everything of the query but the cursor. */
export type ProductListKeyFilters = Omit<ListProductsQuery, "cursor">;

/** A guest's cart or a buyer's: one type, so one hook can read either. */
export type CartKey = readonly ["cart", "guest" | "user", string | null];

/**
 * The key tree:
 *
 *   ["categories"]
 *   ["banners"]
 *   ["products"]
 *   ["products", "list", { category, q, sort }]   one catalog list
 *   ["products", "featured"]                      Beranda's featured row
 *   ["products", "detail", slug]                  one product page
 *   ["wishlist", "ids"]                           the saved slugs (hearts)
 *   ["wishlist", "list"]                          the wishlist screen's pages
 *   ["cart", "guest", token]                      a guest cart; token null before the first add
 *   ["cart", "user", userId]                      a logged-in buyer's cart
 *   ["account", userId, "addresses"]              the address book
 *   ["account", userId, "quotes", addressId]      courier prices to one address
 *   ["account", userId, "preview", cart, choice]  checkout's totals
 *   ["account", userId, "orders", "list"]         the order history's pages
 *   ["account", userId, "orders", "detail", id]   one order
 *   ["account", userId, "orders", "payment", id]  the order's Snap session
 *
 * Everything from ["wishlist"] down is the buyer's own data. ["cart",
 * "user"] and ["account"] carry the buyer's id, so one buyer's data can
 * never answer another's query, and a logout removes them by prefix
 * (src/lib/session-wiring.ts). It is NEVER persisted to disk
 * (shouldPersistQuery in query-persist.ts allow-lists the catalog keys
 * only, so a new scope is excluded until someone adds it there).
 */
export const queryKeys = {
  categories: ["categories"] as const,
  banners: ["banners"] as const,
  products: {
    all: ["products"] as const,
    lists: () => [...queryKeys.products.all, "list"] as const,
    list: (filters: ProductListKeyFilters) =>
      [...queryKeys.products.lists(), filters] as const,
    featured: () => [...queryKeys.products.all, "featured"] as const,
    detail: (slug: string) =>
      [...queryKeys.products.all, "detail", slug] as const,
  },
  wishlist: {
    all: ["wishlist"] as const,
    ids: () => [...queryKeys.wishlist.all, "ids"] as const,
    list: () => [...queryKeys.wishlist.all, "list"] as const,
    toggle: ["wishlist", "toggle"] as const,
  },
  cart: {
    all: ["cart"] as const,
    guest: (token: string | null): CartKey => ["cart", "guest", token],
    users: ["cart", "user"] as const,
    user: (userId: string): CartKey => ["cart", "user", userId],
  },
  account: {
    all: ["account"] as const,
    user: (userId: string) => [...queryKeys.account.all, userId] as const,
    addresses: (userId: string) =>
      [...queryKeys.account.user(userId), "addresses"] as const,
    quotes: (userId: string, addressId: string) =>
      [...queryKeys.account.user(userId), "quotes", addressId] as const,
    previews: (userId: string) =>
      [...queryKeys.account.user(userId), "preview"] as const,
    preview: (userId: string, cart: string, choice: CheckoutPreviewRequest) =>
      [...queryKeys.account.previews(userId), cart, choice] as const,
    orders: (userId: string) =>
      [...queryKeys.account.user(userId), "orders"] as const,
    orderList: (userId: string) =>
      [...queryKeys.account.orders(userId), "list"] as const,
    order: (userId: string, orderId: string) =>
      [...queryKeys.account.orders(userId), "detail", orderId] as const,
    payment: (userId: string, orderId: string) =>
      [...queryKeys.account.orders(userId), "payment", orderId] as const,
  },
};
