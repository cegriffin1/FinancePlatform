/**
 * Hard appointment booking gate — separate from public intake and educational demo.
 *
 * Default: preference-only (requested, not confirmed).
 * Hard booking requires explicit env AND org setting hard_booking_enabled.
 */

export function isEnvHardBookingEnabled(
  raw = process.env.ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED,
): boolean {
  const v = String(raw ?? "")
    .trim()
    .toLowerCase();
  return v === "true" || v === "1" || v === "yes" || v === "on" || v === "open";
}

export function canHardBookAppointments(orgHardBookingEnabled: boolean): boolean {
  return isEnvHardBookingEnabled() && orgHardBookingEnabled;
}
