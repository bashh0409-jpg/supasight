const NOTES_STORAGE_KEY = "supasight:project-notes";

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

const serverSnapshot: NotesSnapshot = { notes: [], error: null };
let clientSnapshot: NotesSnapshot | null = null;
const listeners = new Set<() => void>();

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
        clientSnapshot = serverSnapshot;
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

export function getServerNotesSnapshot() {
  return serverSnapshot;
}

function notifyListeners() {
  listeners.forEach((notify) => notify());
}

export function subscribeToNotes(listener: () => void) {
  listeners.add(listener);

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== NOTES_STORAGE_KEY && event.key !== null) return;
    try {
      const saved = event.newValue;
      const parsed = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(parsed) || !parsed.every(isNote)) {
        throw new Error("Saved notes have an invalid format.");
      }
      clientSnapshot = { notes: parsed, error: null };
    } catch (storageError) {
      console.error("Could not sync saved notes.", storageError);
      clientSnapshot = {
        notes: clientSnapshot?.notes ?? [],
        error: "Saved notes could not be synced from another tab.",
      };
    }
    notifyListeners();
  };

  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function saveNotes(notes: Note[]) {
  const sortedNotes = [...notes].sort(
    (first, second) =>
      new Date(second.updatedAt).getTime() -
      new Date(first.updatedAt).getTime(),
  );

  try {
    window.localStorage.setItem(
      NOTES_STORAGE_KEY,
      JSON.stringify(sortedNotes),
    );
    clientSnapshot = { notes: sortedNotes, error: null };
  } catch (storageError) {
    console.error("Could not save notes.", storageError);
    clientSnapshot = {
      notes: sortedNotes,
      error: "Notes changed but could not be saved in this browser.",
    };
  }

  notifyListeners();
}

export function createNote(title: string, content: string) {
  const note: Note = {
    id: crypto.randomUUID(),
    title,
    content,
    updatedAt: new Date().toISOString(),
  };
  saveNotes([...getNotesSnapshot().notes, note]);
  return note;
}

export function updateNote(noteId: string, title: string, content: string) {
  const notes = getNotesSnapshot().notes.map((note) =>
    note.id === noteId
      ? { ...note, title, content, updatedAt: new Date().toISOString() }
      : note,
  );
  saveNotes(notes);
  return getNotesSnapshot().error;
}
