import { describe, expect, it } from "@jest/globals";
import { ApiError } from "@goshop/shared";

import { failureKind } from "./failure";

const error = (status: number, code: string) =>
  new ApiError({ status, code, message: "x" });

describe("failureKind", () => {
  it("a dropped connection is offline only when the phone says so", () => {
    expect(failureKind(error(0, "NETWORK_ERROR"), false)).toBe("offline");
    expect(failureKind(error(0, "NETWORK_ERROR"), true)).toBe("no-answer");
  });

  it.each([
    [0, "CLIENT_TIMEOUT"],
    [409, "IDEMPOTENCY_IN_PROGRESS"],
    [502, "INVALID_RESPONSE"],
    [504, "TIMEOUT"],
  ])("%i %s: no answer, the work may be done", (status, code) => {
    expect(failureKind(error(status, code), true)).toBe("no-answer");
  });

  it.each([
    [500, "INTERNAL_ERROR"],
    [503, "UPSTREAM_UNAVAILABLE"],
    [200, "INVALID_RESPONSE"],
  ])("%i %s: the server has a problem", (status, code) => {
    expect(failureKind(error(status, code), true)).toBe("server");
  });

  it("a 4xx is a no", () => {
    expect(failureKind(error(409, "CART_EMPTY"), true)).toBe("refused");
  });

  it("anything else is a bug of ours", () => {
    expect(failureKind(new Error("x"), true)).toBe("server");
  });
});
