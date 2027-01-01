// Cart, checkout and order values as the API sends them, complete and
// valid; a test overrides only the fields it is about.
import type {
  Address,
  Cart,
  CartLine,
  CheckoutPreview,
  Order,
  OrderSummary,
  PaymentSession,
  ShippingQuote,
} from "@goshop/shared";

const idr = (amount: number) => ({ amount, currency: "IDR" as const });

export const ORDER_ID = "22222222-2222-4222-8222-222222222222";
export const VARIANT_ID = "33333333-3333-4333-8333-333333333333";

export const cartLine = (overrides: Partial<CartLine> = {}): CartLine => {
  const quantity = overrides.quantity ?? 1;
  const price = overrides.unit_price ?? idr(89_000);
  return {
    variant_id: VARIANT_ID,
    product_id: "p1",
    product_slug: "kaos-polos",
    product_name: "Kaos Polos",
    variant_name: "M",
    sku: "KAOS-M",
    quantity,
    unit_price: price,
    price_when_added: price,
    line_total: idr(price.amount * quantity),
    stock: 10,
    weight_grams: 200,
    problem: null,
    ...overrides,
  };
};

export const cartOf = (...lines: CartLine[]): Cart => ({
  lines,
  item_count: lines.reduce((sum, line) => sum + line.quantity, 0),
  subtotal: idr(lines.reduce((sum, line) => sum + line.line_total.amount, 0)),
});

export const address = (overrides: Partial<Address> = {}): Address => ({
  id: "44444444-4444-4444-8444-444444444444",
  label: "Rumah",
  recipient_name: "Budi Santoso",
  phone: "081234567890",
  street: "Jl. Merdeka 1",
  city: "Bandung",
  province: "Jawa Barat",
  postal_code: "40111",
  is_default: true,
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
  ...overrides,
});

export const quote = (
  overrides: Partial<ShippingQuote> = {},
): ShippingQuote => ({
  courier: "jne",
  courier_name: "JNE",
  service: "REG",
  service_name: "Reguler",
  price: idr(18_000),
  etd: "2-3 days",
  ...overrides,
});

export const preview = (
  cart: Cart,
  {
    shipping = null,
    voucher = null,
    discount = 0,
  }: Partial<Pick<CheckoutPreview, "shipping" | "voucher">> & {
    discount?: number;
  } = {},
): CheckoutPreview => {
  const fee = shipping?.price.amount ?? 0;
  return {
    lines: cart.lines,
    totals: {
      subtotal: cart.subtotal,
      discount: idr(discount),
      shipping_fee: idr(fee),
      total: idr(cart.subtotal.amount - discount + fee),
      weight_grams: 200,
    },
    shipping,
    voucher,
  };
};

/** An order just placed; its deadline is a day after the test's clock. */
export const order = (overrides: Partial<Order> = {}): Order => ({
  id: ORDER_ID,
  code: "GS-20261030-7KQ2M9",
  status: "pending_payment",
  cancel_reason: null,
  items: [
    {
      id: "item-1",
      variant_id: VARIANT_ID,
      product_name: "Kaos Polos",
      variant_name: "M",
      sku: "KAOS-M",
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
  payment_expires_at: new Date(Date.now() + 86_400_000).toISOString(),
  paid_at: null,
  shipped_at: null,
  completed_at: null,
  cancelled_at: null,
  created_at: "2026-10-30T00:00:00Z",
  updated_at: "2026-10-30T00:00:00Z",
  ...overrides,
});

export const orderSummary = (
  overrides: Partial<OrderSummary> = {},
): OrderSummary => ({
  id: ORDER_ID,
  code: "GS-20261030-7KQ2M9",
  status: "pending_payment",
  total: idr(107_000),
  payment_expires_at: "2026-10-31T00:00:00Z",
  created_at: "2026-10-30T00:00:00Z",
  updated_at: "2026-10-30T00:00:00Z",
  ...overrides,
});

export const SNAP_URL =
  "https://app.sandbox.midtrans.com/snap/v4/redirection/abc";

export const payment = (
  overrides: Partial<PaymentSession> = {},
): PaymentSession => ({
  id: "payment-1",
  order_id: ORDER_ID,
  provider: "midtrans",
  status: "pending",
  amount: idr(107_000),
  token: "snap-token",
  redirect_url: SNAP_URL,
  client_key: "SB-Mid-client-placeholder",
  expires_at: "2026-10-31T00:00:00Z",
  created_at: "2026-10-30T00:00:00Z",
  ...overrides,
});
