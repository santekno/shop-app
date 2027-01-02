import { describe, expect, it } from "vitest";
import { apiError } from "../test/fixtures.ts";
import { apiFieldErrors, fieldMessage } from "./field-messages.ts";

describe("fieldMessage", () => {
  it.each([
    ["is required", "Wajib diisi."],
    ["must be between 8 and 128 characters", "Harus 8 sampai 128 karakter."],
    ["must be at least 8 characters", "Minimal 8 karakter."],
    ["must be at most 100 characters", "Paling panjang 100 karakter."],
    [
      "must be an email address",
      "Masukkan alamat email yang benar, misalnya budi@example.com.",
    ],
    [
      "must be an email address (ASCII)",
      "Masukkan alamat email yang benar, misalnya budi@example.com.",
    ],
    [
      "must contain only ASCII characters",
      "Gunakan huruf tanpa aksen, angka dan tanda baca biasa saja.",
    ],
    ["must not be only spaces", "Tidak boleh hanya berisi spasi."],
    [
      "is too common; choose another password",
      "Kata sandi ini terlalu umum dan mudah ditebak. Pilih kata sandi lain.",
    ],
    [
      "must be valid UTF-8 text without NUL characters",
      "Berisi karakter yang tidak didukung.",
    ],
  ])("translates %j", (apiText, text) => {
    expect(fieldMessage(apiText)).toBe(text);
  });

  it.each([
    "must be one of buyer, seller",
    "is required!",
    "this is required",
    "must be between eight and ten characters",
  ])("shows %j as the API wrote it", (apiText) => {
    expect(fieldMessage(apiText)).toBe(apiText);
  });
});

describe("apiFieldErrors", () => {
  const error = apiError(400, "VALIDATION_FAILED", {
    password: "is required",
    email: "must be an email address",
    body: "is not JSON",
  });

  it("lists the form's own fields in the form's order, translated", () => {
    expect(apiFieldErrors(error, ["email", "password", "name"])).toEqual([
      {
        field: "email",
        message: "Masukkan alamat email yang benar, misalnya budi@example.com.",
      },
      { field: "password", message: "Wajib diisi." },
    ]);
  });

  it("is empty for another error", () => {
    expect(apiFieldErrors(apiError(401, "UNAUTHORIZED"), ["email"])).toEqual(
      [],
    );
    expect(apiFieldErrors(new Error("x"), ["email"])).toEqual([]);
  });
});
