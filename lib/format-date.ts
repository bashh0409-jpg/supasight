type FormatDateOptions = {
  fallback: string;
  timeZone?: string;
};

export function formatDate(
  value: string | null | undefined,
  { fallback, timeZone }: FormatDateOptions,
) {
  if (!value) {
    return fallback;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return fallback;
  }

  return new Intl.DateTimeFormat("en-ZA", {
    dateStyle: "medium",
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}
