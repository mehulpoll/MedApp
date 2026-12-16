/**
 * Pilot sign-in: there is no SMS provider yet. Each invited user gets a 6-digit access code.
 * Under the hood the phone number maps to a private login address and the code is its password.
 */
export function normalisePhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function phoneToLogin(phone: string): string {
  return `p${normalisePhone(phone)}@pilot.dtm.invalid`;
}

export const DEFAULT_ACCESS_DAYS = 10;
