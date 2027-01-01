import { describe, expect, it } from "@jest/globals";

import { paymentStep } from "./payment-navigation";

describe("paymentStep", () => {
  it.each([
    "https://app.sandbox.midtrans.com/snap/v4/redirection/abc",
    "https://3ds.bank.example/acs?x=1",
    "https://shop.example.com/pembayaran/selesai/lain",
    "about:blank",
  ])("loads %s", (url) => {
    expect(paymentStep(url)).toEqual({ kind: "load" });
  });

  it.each([
    "https://shop.example.com/pembayaran/selesai?order_id=GS-1&transaction_status=settlement",
    "goshop://pembayaran/selesai?order_id=GS-1",
  ])("%s ends the payment", (url) => {
    expect(paymentStep(url)).toEqual({ kind: "finish" });
  });

  it("hands a wallet's link to the wallet", () => {
    const url = "gojek://gopay/merchanttransfer?tref=1";
    expect(paymentStep(url)).toEqual({ kind: "open", url, fallback: null });
  });

  it("rewrites Android's intent: link, with its fallback page", () => {
    expect(
      paymentStep(
        "intent://gopay/pay?tref=1#Intent;scheme=gojek;package=com.gojek.app;S.browser_fallback_url=https%3A%2F%2Fgojek.example%2Fapp;end",
      ),
    ).toEqual({
      kind: "open",
      url: "gojek://gopay/pay?tref=1",
      fallback: "https://gojek.example/app",
    });
  });

  it.each([
    "intent://x#Intent;scheme=dana;S.browser_fallback_url=javascript%3Aalert(1);end",
    "intent://x#Intent;scheme=dana;S.browser_fallback_url=%E0%A4%A;end",
    "intent://x#Intent;scheme=dana;end",
  ])("trusts no other fallback: %s", (url) => {
    expect(paymentStep(url)).toEqual({
      kind: "open",
      url: "dana://x",
      fallback: null,
    });
  });

  it.each([
    "http://app.midtrans.com/",
    "javascript:alert(1)",
    "file:///data/data/com.santekno.goshop/",
    "tel:0812",
    "intent://x#Intent;scheme=tel;end",
    "intent://x",
    "https://",
    "not a url",
  ])("ignores %s", (url) => {
    expect(paymentStep(url)).toEqual({ kind: "ignore" });
  });
});
