export const LEAD_EMAIL_MAX_LENGTH = 254;

export function isLeadEmail(value: string): boolean {
  return value.length <= LEAD_EMAIL_MAX_LENGTH && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
