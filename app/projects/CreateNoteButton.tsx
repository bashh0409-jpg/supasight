"use client";

import { useState, type FormEvent } from "react";
import { StickyNotePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import AnimatedModal from "../components/AnimatedModal";
import { createNote, getNotesSnapshot } from "./notes-store";

export default function CreateNoteButton() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  function finishClose() {
    setIsOpen(false);
    setTitle("");
    setBody("");
    setError(null);
  }

  function handleCreate(
    event: FormEvent<HTMLFormElement>,
    requestClose: () => void,
  ) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Enter a title for the note.");
      return;
    }

    createNote(trimmedTitle, body);
    const saveError = getNotesSnapshot().error;
    if (saveError) {
      setError(saveError);
      return;
    }

    requestClose();
    router.push("/projects?view=notes");
  }

  return (
    <>
      <button
        type="button"
        aria-label="Create note"
        title="Create note"
        onClick={() => setIsOpen(true)}
        className="flex h-6 w-6 items-center justify-center rounded bg-black text-white transition hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40"
      >
        <StickyNotePlus size={16} aria-hidden="true" />
      </button>

      {isOpen && (
        <AnimatedModal onClose={finishClose}>
          {(requestClose, isClosing) => (
            <form
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-note-title"
              onSubmit={(event) => handleCreate(event, requestClose)}
              className="modal-dialog w-full max-w-72 rounded-2xl border border-black/10 bg-white p-2 text-xs font-medium text-black shadow-xl"
            >
            <h2
              id="create-note-title"
              className="my-2 px-2 text-xs font-semibold leading-tight"
            >
              New note
            </h2>
            <p className="my-2 px-2 text-xs font-semibold leading-tight text-black/50">
              Add a title and body for your note.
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
              className="mt-2 min-h-24 w-full resize-y rounded-md bg-black/10 p-2 text-xs leading-5 outline-none focus:ring-2 focus:ring-black/15"
            />
            {error && (
              <p role="alert" className="px-2 pt-2 text-[10px] leading-4 text-red-600">
                {error}
              </p>
            )}
            <div className="mt-2 flex w-full justify-between gap-1 pt-2">
              <button
                type="button"
                onClick={requestClose}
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
                Create
              </button>
            </div>
            </form>
          )}
        </AnimatedModal>
      )}
    </>
  );
}
