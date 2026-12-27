"use client";

import { useState, type FormEvent } from "react";
import { StickyNotePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import AnimatedModal from "../components/AnimatedModal";
import { useNotifications } from "../components/NotificationProvider";
import { createNote, type Note } from "./note-actions";
import NoteEditorForm from "./NoteEditorForm";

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
            <NoteEditorForm
              variant="create"
              titleId="create-note-title"
              heading="New note"
              description="Add a title and body for your note."
              title={title}
              body={body}
              error={error}
              pending={isPending}
              closing={isClosing}
              submitLabel="Create"
              pendingLabel="Creating..."
              onTitleChange={setTitle}
              onBodyChange={setBody}
              onCancel={requestClose}
              onSubmit={(event) => void handleCreate(event, requestClose)}
            />
          )}
        </AnimatedModal>
      )}
    </>
  );
}
