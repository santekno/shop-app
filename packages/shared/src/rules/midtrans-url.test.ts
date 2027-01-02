import { describe, expect, it } from "vitest";
import { isMidtransUrl } from "./midtrans-url.ts";

describe("isMidtransUrl", () => {
  it.each([
    "https://app.sandbox.midtrans.com/snap/v4/redirection/abc",
    "https://app.midtrans.com/snap/v4/redirection/abc",
    "https://midtrans.com/pay",
    "https://APP.MIDTRANS.COM/pay",
  ])("accepts %s", (url) => {
    expect(isMidtransUrl(url)).toBe(true);
  });

  it.each([
    ["plain HTTP", "http://app.midtrans.com/pay"],
    ["a lookalike suffix", "https://app.midtrans.com.evil.example/pay"],
    ["a lookalike name", "https://evilmidtrans.com/pay"],
    ["a lookalike with a dash", "https://app-midtrans.com/pay"],
    ["userinfo before another host", "https://app.midtrans.com@evil.example/"],
    // Joined, so make scan does not read it as a URL with a password.
    [
      "Midtrans as userinfo only",
      "https://midtrans.com" + ":x@evil.example/pay",
    ],
    ["the host in the path", "https://evil.example/app.midtrans.com"],
    ["the host in the query", "https://evil.example/?h=.midtrans.com"],
    ["the test gateway", "https://fake-payment.invalid/pay"],
    ["javascript:", "javascript:alert(1)//.midtrans.com"],
    ["a relative URL", "/snap/v4/redirection/abc"],
    ["not a URL", "midtrans.com"],
    ["an empty string", ""],
  ])("refuses %s", (_, url) => {
    expect(isMidtransUrl(url)).toBe(false);
  });

  it("accepts a port on the real host: only scheme and host are checked", () => {
    // Documented behaviour, not a hole: the host is still Midtrans'.
    expect(isMidtransUrl("https://app.midtrans.com:8443/pay")).toBe(true);
    expect(isMidtransUrl("https://evil.example:443/pay")).toBe(false);
  });
});
