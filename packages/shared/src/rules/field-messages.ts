import { isApiError } from "../api/errors.ts";

/**
 * Indonesian text for the API's field messages. The API writes `details`
 * in English (apps/api/internal/httpapi/validate.go and the auth policy);
 * the contract calls them safe to show, so a message missing from this
 * list is shown as the API wrote it. Nothing here decides what happens
 * next: that is always the error `code`. These lines only choose words.
 */
const FIELD_MESSAGES: readonly [RegExp, (match: RegExpMatchArray) => string][] =
  [
    [/^is required$/, () => "Wajib diisi."],
    [
      /^must be between (\d+) and (\d+) characters$/,
      ([, low = "", high = ""]) => `Harus ${low} sampai ${high} karakter.`,
    ],
    [
      /^must be at least (\d+) characters$/,
      ([, low = ""]) => `Minimal ${low} karakter.`,
    ],
    [
      /^must be at most (\d+) characters$/,
      ([, high = ""]) => `Paling panjang ${high} karakter.`,
    ],
    [
      /^must be an email address/,
      () => "Masukkan alamat email yang benar, misalnya budi@example.com.",
    ],
    [
      /^must contain only ASCII characters$/,
      () => "Gunakan huruf tanpa aksen, angka dan tanda baca biasa saja.",
    ],
    [/^must not be only spaces$/, () => "Tidak boleh hanya berisi spasi."],
    [
      /^is too common/,
      () =>
        "Kata sandi ini terlalu umum dan mudah ditebak. Pilih kata sandi lain.",
    ],
    // Addresses (Bab 11 artikel 02): the sdk's Indonesian rules.
    [
      /^must be an Indonesian phone number/,
      () =>
        "Masukkan nomor telepon Indonesia, misalnya 081234567890 atau +6281234567890.",
    ],
    [
      /^must be a 5-digit Indonesian postal code$/,
      () =>
        "Kode pos terdiri dari 5 angka dan tidak diawali 0, misalnya 40111.",
    ],
    [
      /^must be valid UTF-8 text without NUL characters$/,
      () => "Berisi karakter yang tidak didukung.",
    ],
  ];

/** The Indonesian text for one of the API's field messages. */
export const fieldMessage = (apiText: string): string => {
  for (const [pattern, text] of FIELD_MESSAGES) {
    const match = apiText.match(pattern);
    if (match !== null) return text(match);
  }
  return apiText;
};

/**
 * The form fields a 400 VALIDATION_FAILED complains about, in the order of
 * `fields`, each with its Indonesian text. Empty for any other error, and
 * for a complaint about something that is not one of the form's fields.
 * The apps turn each entry into a React Hook Form error.
 */
export const apiFieldErrors = <Field extends string>(
  error: unknown,
  fields: readonly Field[],
): { field: Field; message: string }[] => {
  if (!isApiError(error, "VALIDATION_FAILED")) return [];
  return fields.flatMap((field) => {
    const detail = error.details[field];
    return typeof detail === "string"
      ? [{ field, message: fieldMessage(detail) }]
      : [];
  });
};
