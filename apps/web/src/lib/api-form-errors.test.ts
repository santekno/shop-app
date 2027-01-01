import { ApiError } from "@goshop/shared";
import type { UseFormSetError } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import { setApiFieldErrors } from "./api-form-errors.ts";

interface Form {
  name: string;
  email: string;
  password: string;
}

const validationFailed = (details: Record<string, unknown>) =>
  new ApiError({
    status: 400,
    code: "VALIDATION_FAILED",
    message: "invalid",
    details,
  });

describe("setApiFieldErrors", () => {
  const setup = () => vi.fn<UseFormSetError<Form>>();

  it("puts each detail on its field, in the form's order, focusing only the first", () => {
    const setError = setup();

    const applied = setApiFieldErrors<Form>(
      validationFailed({
        password: "is too common; pick another",
        email: "must be an email address",
      }),
      setError,
      ["name", "email", "password"],
    );

    expect(applied).toBe(true);
    expect(setError.mock.calls).toEqual([
      [
        "email",
        {
          type: "server",
          message:
            "Masukkan alamat email yang benar, misalnya budi@example.com.",
        },
        { shouldFocus: true },
      ],
      [
        "password",
        {
          type: "server",
          message:
            "Kata sandi ini terlalu umum dan mudah ditebak. Pilih kata sandi lain.",
        },
        { shouldFocus: false },
      ],
    ]);
  });

  it("ignores details for anything that is not one of the form's fields", () => {
    const setError = setup();

    const applied = setApiFieldErrors<Form>(
      validationFailed({ body: "must be JSON", role: "is required" }),
      setError,
      ["name", "email", "password"],
    );

    expect(applied).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });

  it("ignores a field whose detail is not text", () => {
    const setError = setup();

    const applied = setApiFieldErrors<Form>(
      validationFailed({ email: { reason: "x" }, name: "is required" }),
      setError,
      ["name", "email"],
    );

    expect(applied).toBe(true);
    expect(setError).toHaveBeenCalledExactlyOnceWith(
      "name",
      { type: "server", message: "Wajib diisi." },
      { shouldFocus: true },
    );
  });

  it("takes field details only from VALIDATION_FAILED", () => {
    const setError = setup();
    const conflict = new ApiError({
      status: 409,
      code: "EMAIL_TAKEN",
      message: "taken",
      details: { email: "is already registered" },
    });

    expect(setApiFieldErrors<Form>(conflict, setError, ["email"])).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });

  it.each([
    [
      "another ApiError",
      new ApiError({ status: 409, code: "EMAIL_TAKEN", message: "x" }),
    ],
    ["a plain Error", new Error("VALIDATION_FAILED")],
    ["undefined", undefined],
  ])("does nothing for %s", (_, error) => {
    const setError = setup();

    expect(setApiFieldErrors<Form>(error, setError, ["email"])).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });
});
