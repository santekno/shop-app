import { apiFieldErrors } from "@goshop/shared";
import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";

/**
 * Puts a 400 VALIDATION_FAILED's `details` on the form's fields.
 *
 * The API answers `{"code":"VALIDATION_FAILED","details":{"password":
 * "is too common; …"}}`, one entry per invalid field, named as in the
 * request body: the same names the form registered. setError marks each
 * field invalid with its message, exactly as a client-side rule would, so
 * TextField shows it under the input (aria-describedby) and the first one
 * gets the focus. Only the form's own `fields` are taken; an entry for
 * anything else (such as "body") is left to the caller.
 *
 * Returns whether any field got an error.
 */
export const setApiFieldErrors = <T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly FieldPath<T>[],
): boolean => {
  const found = apiFieldErrors(error, fields);
  found.forEach(({ field, message }, index) => {
    setError(
      field,
      { type: "server", message },
      // Only the first takes the focus.
      { shouldFocus: index === 0 },
    );
  });
  return found.length > 0;
};
