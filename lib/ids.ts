const UUID_BODY =
  "[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";

export const UUID_PATTERN = new RegExp(`^${UUID_BODY}$`, "i");

export const CANVAS_ITEM_KEY_PATTERN = new RegExp(
  `^(?:image:${UUID_BODY}|shape:\\d+)$`,
  "i",
);

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}
