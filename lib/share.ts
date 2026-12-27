export type ShareMode = "private" | "everyone" | "specific";

export const SHARE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const SHARE_EMAIL_MAX_LENGTH = 254;

export function isShareMode(value: unknown): value is ShareMode {
  return value === "private" || value === "everyone" || value === "specific";
}

export function isShareEmail(value: string) {
  return (
    value.length <= SHARE_EMAIL_MAX_LENGTH && SHARE_EMAIL_PATTERN.test(value)
  );
}
