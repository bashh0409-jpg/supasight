"use client";

import { useState, type FormEvent } from "react";
import {
  Archive,
  Copy,
  CopyPlus,
  EllipsisVertical,
  Pin,
  Share2,
  Shredder,
  SquarePen,
} from "lucide-react";
import {
  performNoteMenuAction,
  updateNote,
  type Note,
  type NoteMenuAction,
} from "./note-actions";
import CreateNoteButton from "./CreateNoteButton";
import NoteEditorForm from "./NoteEditorForm";
import AnimatedModal from "../components/AnimatedModal";
import ActionFlyout from "../components/ActionFlyout";
import { useFlyoutMenu } from "../components/useFlyoutMenu";
import { useNotifications } from "../components/NotificationProvider";
import ShareNoteModal from "./ShareNoteModal";
import { useNotesList } from "./use-notes-list";

function formatUpdatedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently updated";
  return `Updated ${date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  })}`;
}

function NotesSkeleton({ archived }: { archived: boolean }) {
  return (
    <div
      role="status"
      aria-label={archived ? "Loading archived notes" : "Loading notes"}
      className="w-full"
    >
      <span className="sr-only">
        {archived ? "Loading archived notes" : "Loading notes"}
      </span>
      <div
        aria-hidden="true"
        className="mb-6 flex animate-pulse items-center justify-between"
      >
        <div className="h-4 w-24 rounded bg-black/10" />
      </div>
      <div
        aria-hidden="true"
        className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
      >
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="min-h-44 animate-pulse rounded-md border border-black/10 p-4"
          >
            <div className="h-3 w-2/3 rounded bg-black/10" />
            <div className="mt-2 h-2 w-1/3 rounded bg-black/5" />
            <div className="mt-6 h-2 w-full rounded bg-black/5" />
            <div className="mt-2 h-2 w-5/6 rounded bg-black/5" />
            <div className="mt-2 h-2 w-2/3 rounded bg-black/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function NotesContent({
  archived = false,
  archivedProjectCount = 0,
}: {
  archived?: boolean;
  archivedProjectCount?: number;
}) {
  const { notify } = useNotifications();
  const {
    notes,
    setNotes,
    loadError,
    legacyNotes,
    setLegacyNotes,
    migrationError,
    isMigrating,
    reloadNotes,
    handleImportLegacyNotes,
    isLoading,
  } = useNotesList(archived);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [menuFailure, setMenuFailure] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<NoteMenuAction | null>(
    null,
  );
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [editorError, setEditorError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [shareNote, setShareNote] = useState<Note | null>(null);
  const {
    menuRef,
    menuButtonRef,
    flyoutRef,
    placement: menuPlacement,
    maxHeight: menuMaxHeight,
  } = useFlyoutMenu({
    open: menuOpenId !== null,
    onClose: () => setMenuOpenId(null),
    remeasure: menuFailure,
  });
  function openNote(note: Note, edit = false) {
    setEditingNote(note);
    setTitle(note.title);
    setBody(note.content);
    setEditorError(null);
    setIsEditing(edit);
  }

  function finishClose() {
    setEditingNote(null);
    setIsEditing(false);
    setTitle("");
    setBody("");
    setEditorError(null);
  }

  function cancelEditing() {
    if (editingNote) {
      setTitle(editingNote.title);
      setBody(editingNote.content);
    }
    setIsEditing(false);
    setEditorError(null);
  }

  async function handleSave(
    event: FormEvent<HTMLFormElement>,
    requestClose: () => void,
  ) {
    event.preventDefault();
    if (!editingNote || isSaving) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setEditorError("Enter a title for the note.");
      return;
    }

    setEditorError(null);
    setIsSaving(true);
    try {
      const result = await updateNote(editingNote.id, trimmedTitle, body);
      const updatedNote = result.note;
      if (result.error || !updatedNote) {
        setEditorError(result.error ?? "Could not update this note.");
        return;
      }

      setNotes((current) =>
        current.map((note) =>
          note.id === updatedNote.id ? updatedNote : note,
        ),
      );
      notify("Note updated", `“${trimmedTitle}” was updated.`);
      requestClose();
    } catch (saveError: unknown) {
      console.error("Could not update note:", saveError);
      setEditorError("Could not update this note. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleMenuAction(note: Note, action: NoteMenuAction) {
    if (pendingAction) return;
    if (
      action === "delete" &&
      !window.confirm(`Delete “${note.title}”? This cannot be undone.`)
    ) {
      return;
    }

    setMenuFailure(null);
    setPendingAction(action);
    try {
      const result = await performNoteMenuAction(note.id, action);
      if (result.error) {
        setMenuFailure(result.error);
        return;
      }

      const actionNotifications: Record<
        NoteMenuAction,
        { title: string; message: string }
      > = {
        pin: {
          title: "Note pinned",
          message: `“${note.title}” is now pinned.`,
        },
        unpin: {
          title: "Note unpinned",
          message: `“${note.title}” is no longer pinned.`,
        },
        duplicate: {
          title: "Note duplicated",
          message: `“${note.title}” was duplicated.`,
        },
        archive: {
          title: "Note archived",
          message: `“${note.title}” was moved to the archive.`,
        },
        unarchive: {
          title: "Note restored",
          message: `“${note.title}” was restored from the archive.`,
        },
        delete: {
          title: "Note deleted",
          message: `“${note.title}” was deleted.`,
        },
      };

      if (action === "pin" || action === "unpin") {
        setNotes((current) =>
          current
            .map((item) =>
              item.id === note.id
                ? { ...item, isPinned: result.isPinned === true }
                : item,
            )
            .sort(
              (first, second) =>
                Number(second.isPinned) - Number(first.isPinned),
            ),
        );
      } else if (action === "delete" || action === "archive" || action === "unarchive") {
        setNotes((current) => current.filter((item) => item.id !== note.id));
      } else {
        void reloadNotes();
      }

      setMenuOpenId(null);
      notify(
        actionNotifications[action].title,
        actionNotifications[action].message,
      );
    } catch (actionError: unknown) {
      console.error(`Could not ${action} note:`, actionError);
      setMenuFailure(`Could not ${action} note. Please try again.`);
    } finally {
      setPendingAction(null);
    }
  }

  async function handleCopyLink(note: Note) {
    setMenuFailure(null);
    try {
      await navigator.clipboard.writeText(
        new URL(`/notes/${encodeURIComponent(note.id)}`, window.location.origin)
          .toString(),
      );
      notify("Link copied", "The note link was copied to your clipboard.");
      setMenuOpenId(null);
    } catch (copyError: unknown) {
      console.error("Could not copy note link:", copyError);
      setMenuFailure(
        "Could not copy the note link. Check clipboard permissions and try again.",
      );
    }
  }

  if (isLoading) return <NotesSkeleton archived={archived} />;

  const isEmptyState =
    notes.length === 0 &&
    !loadError &&
    !migrationError &&
    !legacyNotes;

  if (archived && isEmptyState) {
    if (archivedProjectCount > 0) return null;

    return (
      <section className="flex w-full items-center justify-center text-center">
        <h1 className="text-sm font-semibold">
          You don’t have any archived content.
        </h1>
      </section>
    );
  }

  if (isEmptyState) {
    return (
      <section className="flex w-full flex-col items-center justify-center">
        <div className="flex max-w-64 flex-col items-center text-center">
          <h1 className="text-sm font-semibold">
            You don’t have any notes yet.
          </h1>
          <div className="mt-2">
            <CreateNoteButton />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full self-start">
      <header className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-sm font-semibold">
          {archived ? "Archived notes" : "Notes"}
        </h1>
      </header>

      {legacyNotes && !archived && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-black/10 bg-black/[0.02] px-3 py-2">
          <p className="text-xs leading-5 text-black/70">
            {legacyNotes.length} note{legacyNotes.length === 1 ? "" : "s"} are
            saved only in this browser. Import them into your signed-in account?
          </p>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => setLegacyNotes(null)}
              disabled={isMigrating}
              className="rounded-md px-2 py-1 text-xs font-semibold text-black/50 hover:bg-black/5 hover:text-black disabled:opacity-50"
            >
              Not now
            </button>
            <button
              type="button"
              onClick={() => void handleImportLegacyNotes()}
              disabled={isMigrating}
              className="rounded-md bg-black px-2 py-1 text-xs font-semibold text-white hover:bg-black/80 disabled:opacity-50"
            >
              {isMigrating ? "Importing..." : "Import notes"}
            </button>
          </div>
        </div>
      )}
      {migrationError && (
        <p role="alert" className="mb-3 text-xs leading-5 text-red-600">
          {migrationError}
        </p>
      )}

      {loadError && (
        <p role="alert" className="mb-3 font-semibold text-xs leading-5 text-red-600">
          {loadError}
        </p>
      )}

      {notes.length === 0 ? (
        archived ? null : (
        <div className="flex max-w-64 flex-col items-center text-center">
          <h2 className="text-sm font-semibold">
            {loadError
              ? "Couldn’t load notes."
              : "You don’t have any notes."}
          </h2>
        </div>
        )
      ) : (
        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {notes.map((note) => (
            <div key={note.id} className="relative pb-8">
              <article className="relative min-h-44 rounded-md border border-black/10 bg-white transition hover:border-black/20">
              <button
                type="button"
                onClick={() => openNote(note)}
                aria-label={`Open note ${note.title}`}
                className="flex min-h-44 w-full flex-col rounded-md p-4 pr-12 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/30"
              >
                <p className="w-full truncate text-sm font-semibold">
                  {note.title}
                </p>
                <p className="mt-1 truncate text-xs font-semibold mute">
                  {formatUpdatedAt(note.updatedAt)}
                </p>
                <p className="my-2 mt-4 line-clamp-5 w-full whitespace-pre-wrap break-words text-xs font-semibold leading-tight text-black/50">
                  {note.content || "No content yet"}
                </p>
              </button>
              {note.isPinned && (
                <Pin
                  aria-label="Pinned"
                  size={13}
                  className="absolute right-3 top-3 text-black/40"
                />
              )}
              </article>
              <div
                ref={menuOpenId === note.id ? menuRef : null}
                className={`absolute bottom-0 right-2 ${
                  menuOpenId === note.id ? "z-20" : ""
                }`}
              >
                <button
                  ref={menuOpenId === note.id ? menuButtonRef : null}
                  type="button"
                  aria-label={`Actions for ${note.title}`}
                  aria-haspopup="menu"
                  aria-expanded={menuOpenId === note.id}
                  onClick={() => {
                    setMenuFailure(null);
                    setMenuOpenId((current) =>
                      current === note.id ? null : note.id,
                    );
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-black/50 transition hover:bg-black/5 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20"
                >
                  <EllipsisVertical size={16} aria-hidden="true" />
                </button>
                {menuOpenId === note.id && (
                  <ActionFlyout
                    flyoutRef={flyoutRef}
                    ariaLabel={`Actions for ${note.title}`}
                    placement={menuPlacement}
                    maxHeight={menuMaxHeight}
                  >
                    <button
                      type="button"
                      role="menuitem"
                      disabled={pendingAction !== null}
                      onClick={() =>
                        void handleMenuAction(
                          note,
                          note.isPinned ? "unpin" : "pin",
                        )
                      }
                      className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-black/10 disabled:opacity-50"
                    >
                      <Pin size={12} /> {note.isPinned ? "Unpin" : "Pin"}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={pendingAction !== null}
                      onClick={() => void handleCopyLink(note)}
                      className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-black/10 disabled:opacity-50"
                    >
                      <Copy size={12} /> Copy link
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={pendingAction !== null}
                      onClick={() => {
                        setMenuOpenId(null);
                        setShareNote(note);
                      }}
                      className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-black/10 disabled:opacity-50"
                    >
                      <Share2 size={12} /> Share
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={pendingAction !== null}
                      onClick={() => void handleMenuAction(note, "duplicate")}
                      className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-black/10 disabled:opacity-50"
                    >
                      <CopyPlus size={12} /> Duplicate
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={pendingAction !== null}
                      onClick={() => {
                        setMenuOpenId(null);
                        openNote(note, true);
                      }}
                      className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-black/10 disabled:opacity-50"
                    >
                      <SquarePen size={12} /> Edit
                    </button>

                    <div className="mt-2 flex flex-col gap-1 border-t border-black/10 pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        disabled={pendingAction !== null}
                        onClick={() =>
                          void handleMenuAction(
                            note,
                            note.isArchived ? "unarchive" : "archive",
                          )
                        }
                        className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-black/10 disabled:opacity-50"
                      >
                        <Archive size={12} />{" "}
                        {note.isArchived ? "Unarchive" : "Archive"}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={pendingAction !== null}
                        onClick={() => void handleMenuAction(note, "delete")}
                        className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-red-600 hover:bg-red-100 disabled:opacity-50"
                      >
                        <Shredder size={12} /> Delete
                      </button>
                    </div>
                    {menuFailure && (
                      <p
                        role="alert"
                        className="px-2 py-1 text-[10px] leading-4 text-red-600"
                      >
                        {menuFailure}
                      </p>
                    )}
                  </ActionFlyout>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {editingNote && (
        <AnimatedModal closeDisabled={isSaving} onClose={finishClose}>
          {(requestClose, isClosing) =>
            isEditing ? (
              <NoteEditorForm
                variant="edit"
                titleId={`edit-note-title-${editingNote.id}`}
                heading="Edit note"
                description="Update the title and body of your note."
                title={title}
                body={body}
                error={editorError}
                pending={isSaving}
                closing={isClosing}
                submitLabel="Save"
                pendingLabel="Saving..."
                onTitleChange={setTitle}
                onBodyChange={setBody}
                onCancel={cancelEditing}
                onSubmit={(event) => void handleSave(event, requestClose)}
              />
            ) : (
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby={`view-note-title-${editingNote.id}`}
                className="modal-dialog max-h-[85vh] w-full max-w-72 overflow-y-auto rounded-2xl border border-black/10 bg-white p-2 text-xs font-medium text-black shadow-xl"
              >
                <h2
                  id={`view-note-title-${editingNote.id}`}
                  className="my-2 px-2 text-xs font-semibold leading-tight"
                >
                  {editingNote.title}
                </h2>
                <p className="my-2 max-h-[55vh] min-h-24 overflow-y-auto whitespace-pre-wrap break-words px-2 text-xs font-semibold leading-tight text-black/50">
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

      {shareNote && (
        <ShareNoteModal
          noteId={shareNote.id}
          noteTitle={shareNote.title}
          onClose={() => setShareNote(null)}
        />
      )}
    </section>
  );
}
