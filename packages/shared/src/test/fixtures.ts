// Checkout and order values for the tests of src/rules, each complete and
// valid; a test overrides only the fields it is about.
import { ApiError } from "../api/errors.ts";
import type {
  Address,
  Cart,
  CartLine,
  Order,
  OrderLatestPayment,
  ShippingQuote,
} from "../api/types.ts";

const idr = (amount: number) => ({ amount, currency: "IDR" as const });

/** An address in Bandung; `is_default` false unless told otherwise. */
export const address = (id: string, overrides: Partial<Address> = {}) =>
  ({
    id,
    label: `Alamat ${id}`,
    recipient_name: "Budi Santoso",
    phone: "081234567890",
    street: `Jl. Merdeka ${id}`,
    city: "Bandung",
    province: "Jawa Barat",
    postal_code: "40111",
    is_default: false,
    created_at: "2026-10-01T00:00:00Z",
    updated_at: "2026-10-01T00:00:00Z",
    ...overrides,
  }) satisfies Address;

/** A courier service: JNE REG at Rp 18.000, "2-3 days", unless told otherwise. */
export const quote = (overrides: Partial<ShippingQuote> = {}) =>
  ({
    courier: "jne",
    courier_name: "JNE",
    service: "REG",
    service_name: "Reguler",
    price: idr(18_000),
    etd: "2-3 days",
    ...overrides,
  }) satisfies ShippingQuote;

/** An order just placed, waiting for payment. */
export const order = (overrides: Partial<Order> = {}) =>
  ({
    id: "order-1",
    code: "GS-20261030-7KQ2M9",
    status: "pending_payment",
    cancel_reason: null,
    items: [
      {
        id: "item-1",
        variant_id: "v1",
        product_name: "Produk v1",
        variant_name: "V1",
        sku: "SKU-V1",
        unit_price: idr(89_000),
        quantity: 1,
        line_total: idr(89_000),
      },
    ],
    totals: {
      subtotal: idr(89_000),
      discount: idr(0),
      shipping_fee: idr(18_000),
      total: idr(107_000),
      weight_grams: 200,
    },
    voucher_code: null,
    shipping: {
      courier: "jne",
      service: "REG",
      tracking_number: null,
      address: {
        recipient_name: "Budi Santoso",
        phone: "081234567890",
        street: "Jl. Merdeka 1",
        city: "Bandung",
        province: "Jawa Barat",
        postal_code: "40111",
      },
    },
    latest_payment: null,
    payment_expires_at: "2026-10-31T00:00:00Z",
    paid_at: null,
    shipped_at: null,
    completed_at: null,
    cancelled_at: null,
    created_at: "2026-10-30T00:00:00Z",
    updated_at: "2026-10-30T00:00:00Z",
    ...overrides,
  }) satisfies Order;

/** The order's last payment attempt (artikel 05), with its status. */
export const latestPayment = (
  status: OrderLatestPayment["status"],
  overrides: Partial<OrderLatestPayment> = {},
) =>
  ({
    status,
    expires_at: "2026-10-31T00:00:00Z",
    updated_at: "2026-10-30T00:05:00Z",
    ...overrides,
  }) satisfies OrderLatestPayment;

/** An ApiError as the client throws it for `code`. */
export const apiError = (
  status: number,
  code: string,
  details: Record<string, unknown> = {},
) => new ApiError({ status, code, message: "boom", details });

/** Formats like the storefront does, for comparing with rendered text. */
export const rupiah = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

/** A cart line: 1 unit of `variantId` at Rp 89.000 unless told otherwise. */
export const cartLine = (
  variantId: string,
  overrides: Partial<CartLine> = {},
): CartLine => {
  const quantity = overrides.quantity ?? 1;
  const unitPrice = overrides.unit_price ?? { amount: 89_000, currency: "IDR" };
  return {
    variant_id: variantId,
    product_id: `p-${variantId}`,
    product_slug: `produk-${variantId}`,
    product_name: `Produk ${variantId}`,
    variant_name: variantId.toUpperCase(),
    sku: `SKU-${variantId.toUpperCase()}`,
    quantity,
    unit_price: unitPrice,
    price_when_added: unitPrice,
    line_total: { amount: unitPrice.amount * quantity, currency: "IDR" },
    stock: 10,
    weight_grams: 200,
    problem: null,
    ...overrides,
  };
};

/** A cart whose count and subtotal add up from its lines. */
export const cartOf = (lines: CartLine[]): Cart => ({
  lines,
  item_count: lines.reduce((sum, line) => sum + line.quantity, 0),
  subtotal: {
    amount: lines.reduce((sum, line) => sum + line.line_total.amount, 0),
    currency: "IDR",
  },
});
