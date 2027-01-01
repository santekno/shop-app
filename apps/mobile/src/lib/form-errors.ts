import { apiFieldErrors } from "@goshop/shared";
import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";

/**
 * Puts a 400 VALIDATION_FAILED's `details` on the form's fields, in
 * Indonesian (the sentences are in packages/shared), and focuses the first.
 * Returns whether any field got one; if not, the caller shows the error
 * above the button. The same as apps/web/src/lib/api-form-errors.ts.
 */
export const setApiFieldErrors = <T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly FieldPath<T>[],
): boolean => {
  const found = apiFieldErrors(error, fields);
  found.forEach(({ field, message }, index) => {
    setError(field, { type: "server", message }, { shouldFocus: index === 0 });
  });
  return found.length > 0;
};
