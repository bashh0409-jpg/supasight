import assert from "node:assert/strict";
import test from "node:test";
import {
  getAvailableHistoryEntry,
  pushHistoryEntry,
} from "../../lib/canvas-history.ts";

const createEntries = (count) =>
  Array.from({ length: count }, (_, id) => ({ id }));

test("keeps only the newest entries", () => {
  const history = [];
  for (const entry of createEntries(12)) pushHistoryEntry(history, entry, 10);
  assert.deepEqual(
    history.map((entry) => entry.id),
    [2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  );
});

test("undoes preview edits, but nothing older, when the history is full", () => {
  const history = createEntries(10);
  const saved = [...history];
  const edit = { id: "edit" };
  pushHistoryEntry(history, edit, 10);

  assert.equal(getAvailableHistoryEntry(history, saved), edit);
  history.pop();
  assert.equal(getAvailableHistoryEntry(history, saved), undefined);
});

test("redoes an edit undone during a preview", () => {
  const saved = createEntries(3);
  const undone = { id: "undone" };
  assert.equal(getAvailableHistoryEntry([undone], saved), undone);
  assert.equal(getAvailableHistoryEntry(saved, saved), undefined);
});

test("allows every entry when no preview is open", () => {
  const history = createEntries(2);
  assert.equal(getAvailableHistoryEntry(history), history[1]);
  assert.equal(getAvailableHistoryEntry([]), undefined);
});
