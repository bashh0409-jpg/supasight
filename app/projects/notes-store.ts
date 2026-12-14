const NOTES_STORAGE_KEY = "supasight:project-notes";
const NOTES_MIGRATION_KEY_PREFIX = "supasight:notes-migrated:";

export type Note = {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
};

export type NotesSnapshot = {
  notes: Note[];
  error: string | null;
};

let clientSnapshot: NotesSnapshot | null = null;

function isNote(value: unknown): value is Note {
  if (!value || typeof value !== "object") return false;
  const note = value as Record<string, unknown>;

  return (
    typeof note.id === "string" &&
    typeof note.title === "string" &&
    typeof note.content === "string" &&
    typeof note.updatedAt === "string"
  );
}

export function getNotesSnapshot() {
  if (!clientSnapshot) {
    try {
      const saved = window.localStorage.getItem(NOTES_STORAGE_KEY);
      if (!saved) {
        clientSnapshot = { notes: [], error: null };
      } else {
        let parsed: unknown;
        try {
          parsed = JSON.parse(saved);
        } catch {
          parsed = null;
        }

        if (Array.isArray(parsed) && parsed.every(isNote)) {
          clientSnapshot = { notes: parsed, error: null };
        } else {
          const title =
            saved
              .split(/\r?\n/)
              .map((line) => line.trim())
              .find(Boolean)
              ?.slice(0, 80) || "Untitled note";
          const migratedNote: Note = {
            id: crypto.randomUUID(),
            title,
            content: saved,
            updatedAt: new Date().toISOString(),
          };
          clientSnapshot = { notes: [migratedNote], error: null };
          try {
            window.localStorage.setItem(
              NOTES_STORAGE_KEY,
              JSON.stringify(clientSnapshot.notes),
            );
          } catch (storageError) {
            console.error("Could not migrate saved notes.", storageError);
            clientSnapshot = {
              notes: [migratedNote],
              error: "Existing notes could not be migrated in this browser.",
            };
          }
        }
      }
    } catch (storageError) {
      console.error("Could not load saved notes.", storageError);
      clientSnapshot = {
        notes: [],
        error: "Saved notes could not be loaded from this browser.",
      };
    }
  }

  return clientSnapshot;
}

export function getPendingLegacyNotes(userId: string) {
  try {
    if (window.localStorage.getItem(`${NOTES_MIGRATION_KEY_PREFIX}${userId}`)) {
      return { notes: [], error: null };
    }
  } catch (storageError) {
    console.error("Could not check note migration status.", storageError);
    return {
      notes: [],
      error: "Could not check whether saved browser notes were migrated.",
    };
  }

  return getNotesSnapshot();
}

export function completeLegacyNotesMigration(userId: string) {
  try {
    window.localStorage.setItem(
      `${NOTES_MIGRATION_KEY_PREFIX}${userId}`,
      "true",
    );
    window.localStorage.removeItem(NOTES_STORAGE_KEY);
    clientSnapshot = { notes: [], error: null };
    return null;
  } catch (storageError) {
    console.error("Could not clear migrated browser notes.", storageError);
    return "Notes were imported, but the local copies could not be cleared.";
  }
}
