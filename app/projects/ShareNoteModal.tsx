"use client";

import ShareResourceModal from "../components/ShareResourceModal";
import {
  getNoteSharingSettings,
  saveNoteSharingSettings,
} from "./note-actions";

export default function ShareNoteModal({
  noteId,
  noteTitle,
  onClose,
}: {
  noteId: string;
  noteTitle: string;
  onClose: () => void;
}) {
  return (
    <ShareResourceModal
      resourceId={noteId}
      resourceTitle={noteTitle}
      kind="note"
      loadSettings={getNoteSharingSettings}
      saveSettings={saveNoteSharingSettings}
      onClose={onClose}
    />
  );
}
