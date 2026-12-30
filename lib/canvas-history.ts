export function pushHistoryEntry<Entry>(
  history: Entry[],
  entry: Entry,
  maximum: number,
) {
  history.push(entry);
  if (history.length > maximum) history.shift();
}

// Entries saved when an agent preview opened can't be undone or redone until it
// closes. This compares entries, not lengths, because a full history drops its
// oldest entry each time one is added.
export function getAvailableHistoryEntry<Entry>(
  history: readonly Entry[],
  savedHistory: readonly Entry[] = [],
) {
  const entry = history.at(-1);
  return entry !== undefined && !savedHistory.includes(entry)
    ? entry
    : undefined;
}
