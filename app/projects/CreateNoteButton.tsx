"use client";

import { useState, type FormEvent } from "react";
import { StickyNotePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import AnimatedModal from "../components/AnimatedModal";
import { useNotifications } from "../components/NotificationProvider";
import { createNote, type Note } from "./note-actions";

export default function CreateNoteButton() {
  const router = useRouter();
  const { notify } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  function finishClose() {
    setIsOpen(false);
    setTitle("");
    setBody("");
    setError(null);
  }

  async function handleCreate(
    event: FormEvent<HTMLFormElement>,
    requestClose: () => void,
  ) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Enter a title for the note.");
      return;
    }

    setError(null);
    setIsPending(true);
    try {
      const result = await createNote(trimmedTitle, body);
      if (result.error || !result.note) {
        setError(result.error ?? "Could not create this note.");
        return;
      }

      window.dispatchEvent(
        new CustomEvent<Note>("supasight:note-created", {
          detail: result.note,
        }),
      );
      notify("Note created", `“${trimmedTitle}” was created.`);
      requestClose();
      router.push("/projects?view=notes");
    } catch (createError: unknown) {
      console.error("Could not create note:", createError);
      setError("Could not create this note. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label="Create note"
        title="Create note"
        onClick={() => setIsOpen(true)}
        className="flex h-7 w-7 items-center justify-center rounded-md bg-black text-white transition hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40"
      >
        <StickyNotePlus size={16} aria-hidden="true" />
      </button>

      {isOpen && (
        <AnimatedModal closeDisabled={isPending} onClose={finishClose}>
          {(requestClose, isClosing) => (
            <form
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-note-title"
              onSubmit={(event) => void handleCreate(event, requestClose)}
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
                disabled={isPending || isClosing}
                onChange={(event) => setTitle(event.target.value)}
                className="mt-1 h-7 w-full rounded-md bg-black/10 px-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-black/15"
              />
              <textarea
                aria-label="Note body"
                placeholder="Note body"
                value={body}
                disabled={isPending || isClosing}
                onChange={(event) => setBody(event.target.value)}
                className="mt-2 font-semibold min-h-24 w-full resize-y rounded-md bg-black/10 p-2 text-xs leading-5 outline-none focus:ring-2 focus:ring-black/15"
              />
              {error && (
                <p
                  role="alert"
                  className="px-2 pt-2 text-[10px] leading-4 text-red-600"
                >
                  {error}
                </p>
              )}
              <div className="mt-2 flex  w-full justify-between gap-1 pt-2">
                <button
                  type="button"
                  onClick={requestClose}
                  disabled={isPending || isClosing}
                  className="h-7 w-full font-semibold rounded bg-black/10 px-2 text-xs font-medium text-black/60 hover:bg-black/20 hover:text-black"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!title.trim() || isPending || isClosing}
                  className="h-7 w-full rounded font-semibold bg-black px-3 text-xs font-medium text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isPending ? "Creating..." : "Create"}
                </button>
              </div>
            </form>
          )}
        </AnimatedModal>
      )}
    </>
  );
}
