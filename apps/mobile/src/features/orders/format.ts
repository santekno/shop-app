/**
 * A date and time from the API (RFC 3339, UTC) in the phone's own time
 * zone: Indonesia has three, and the phone knows which one this is.
 */
const dateTime = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "long",
  timeStyle: "short",
});

export const formatDateTime = (iso: string): string =>
  dateTime.format(new Date(iso));
