"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import {
  getNotesSnapshot,
  getServerNotesSnapshot,
  subscribeToNotes,
  updateNote,
  type Note,
} from "./notes-store";
import AnimatedModal from "../components/AnimatedModal";

function formatUpdatedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently updated";
  return `Updated ${date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  })}`;
}

export default function NotesContent() {
  const snapshot = useSyncExternalStore(
    subscribeToNotes,
    getNotesSnapshot,
    getServerNotesSnapshot,
  );
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  function openNote(note: Note) {
    setEditingNote(note);
    setTitle(note.title);
    setBody(note.content);
    setError(null);
    setIsEditing(false);
  }

  function finishClose() {
    setEditingNote(null);
    setIsEditing(false);
    setTitle("");
    setBody("");
    setError(null);
  }

  function cancelEditing() {
    if (editingNote) {
      setTitle(editingNote.title);
      setBody(editingNote.content);
    }
    setIsEditing(false);
    setError(null);
  }

  function handleSave(
    event: FormEvent<HTMLFormElement>,
    requestClose: () => void,
  ) {
    event.preventDefault();
    if (!editingNote) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Enter a title for the note.");
      return;
    }

    const saveError = updateNote(editingNote.id, trimmedTitle, body);
    if (saveError) {
      setError(saveError);
      return;
    }

    requestClose();
  }

  if (snapshot.notes.length === 0) {
    return (
      <div className="flex max-w-64 flex-col items-center text-center">
        <h1 className="text-sm font-semibold">
          {snapshot.error ? "Couldn’t load notes." : "You don’t have any notes."}
        </h1>
        {snapshot.error && (
          <p role="alert" className="mt-2 text-xs leading-5 text-red-600">
            {snapshot.error}
          </p>
        )}
      </div>
    );
  }

  return (
    <section className="w-full self-start">
      <header className="mb-6">
        <h1 className="text-sm font-semibold">Notes</h1>
      </header>

      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {snapshot.notes.map((note) => (
          <button
            type="button"
            key={note.id}
            onClick={() => openNote(note)}
            aria-label={`Open note ${note.title.trim() || "Untitled note"}`}
            className="flex min-h-44 flex-col rounded-md border border  border-black/10 bg-white p-4 transition hover:border-black/20 hover:bg-black/[0.01]"
          >
            <p className="text-left text-sm capitalize font-semibold">
              {note.title.trim() || "Untitled note"}
            </p>
            <p className="mt-1 truncate text-left text-xs font-semibold mute">
              {formatUpdatedAt(note.updatedAt)}
            </p>
            <p className="my-2 mt-4 line-clamp-5 text-left text-xs font-semibold leading-tight text-black/50">
              {note.content || "No content yet"}
            </p>
          </button>
        ))}
      </div>

      {snapshot.error && (
        <p role="alert" className="mt-3 text-xs text-red-600">
          {snapshot.error}
        </p>
      )}

      {editingNote && (
        <AnimatedModal onClose={finishClose}>
          {(requestClose, isClosing) =>
            isEditing ? (
              <form
                role="dialog"
                aria-modal="true"
                aria-labelledby="edit-note-title"
                onSubmit={(event) => handleSave(event, requestClose)}
                className="modal-dialog max-h-[85vh] w-full max-w-72 overflow-y-auto rounded-2xl border border-black/10 bg-white p-2 text-xs font-medium text-black shadow-xl"
              >
              <h2
                id="edit-note-title"
                className="my-2 px-2 text-xs font-semibold leading-tight"
              >
                Edit note
              </h2>
              <p className="my-2 px-2 text-xs font-semibold leading-tight text-black/50">
                Update the title and body of your note.
              </p>
              <input
                autoFocus
                type="text"
                aria-label="Note title"
                placeholder="Note title"
                value={title}
                maxLength={120}
                required
                onChange={(event) => setTitle(event.target.value)}
                className="mt-1 h-7 w-full rounded-md bg-black/10 px-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-black/15"
              />
              <textarea
                aria-label="Note body"
                placeholder="Note body"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                className="mt-2 min-h-24 max-h-[45vh] w-full resize-y overflow-y-auto rounded-md bg-black/10 p-2 text-xs leading-5 outline-none focus:ring-2 focus:ring-black/15"
              />
              {error && (
                <p
                  role="alert"
                  className="px-2 pt-2 text-[10px] leading-4 text-red-600"
                >
                  {error}
                </p>
              )}
              <div className="mt-2 flex w-full justify-between gap-1 pt-2">
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={isClosing}
                  className="h-7 w-full rounded bg-black/10 px-2 text-xs font-medium text-black/60 hover:bg-black/20 hover:text-black"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!title.trim() || isClosing}
                  className="h-7 w-full rounded bg-black px-3 text-xs font-medium text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Save
                </button>
              </div>
                </form>
              ) : (
                <section
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="view-note-title"
                  className="modal-dialog max-h-[85vh] w-full max-w-72 overflow-y-auto rounded-2xl border border-black/10 bg-white p-2 text-xs font-medium text-black shadow-xl"
                >
              <h2
                id="view-note-title"
                className="my-2 px-2 text-xs capitalize font-semibold leading-tight"
              >
                {editingNote.title.trim() || "Untitled note"}
              </h2>


              <p className="my-2 max-h-[55vh] min-h-24 overflow-y-auto px-2 text-xs whitespace-pre-wrap break-words font-semibold leading-tight text-black/50">
                {editingNote.content || "No content yet"}
              </p>
              <div className="mt-2 flex w-full justify-between gap-1 pt-2">
                <button
                  type="button"
                  onClick={requestClose}
                  disabled={isClosing}
                  className="h-7 w-full rounded bg-black/10 px-2 text-xs font-medium text-black/60 hover:bg-black/20 hover:text-black"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  disabled={isClosing}
                  className="h-7 w-full rounded bg-black px-3 text-xs font-medium text-white hover:bg-black/80"
                >
                  Update
                </button>
              </div>
              </section>
            )
          }
        </AnimatedModal>
      )}
    </section>
  );
}
