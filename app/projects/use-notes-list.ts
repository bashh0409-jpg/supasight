"use client";

import { useEffect, useRef, useState } from "react";

import { useNotifications } from "../components/NotificationProvider";
import { importLegacyNotes, listNotes, type Note } from "./note-actions";
import {
  completeLegacyNotesMigration,
  getPendingLegacyNotes,
  type Note as LegacyNote,
} from "./notes-store";

function isNote(value: unknown): value is Note {
  if (!value || typeof value !== "object") return false;
  const note = value as Record<string, unknown>;

  return (
    typeof note.id === "string" &&
    typeof note.title === "string" &&
    typeof note.content === "string" &&
    typeof note.isPinned === "boolean" &&
    typeof note.isArchived === "boolean" &&
    typeof note.updatedAt === "string"
  );
}

export function useNotesList(archived: boolean) {
  const { notify } = useNotifications();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadedArchive, setLoadedArchive] = useState<boolean | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [legacyNotes, setLegacyNotes] = useState<LegacyNote[] | null>(null);
  const [migrationError, setMigrationError] = useState<string | null>(null);
  const [isMigrating, setIsMigrating] = useState(false);
  const migrationCheckedUserIdRef = useRef<string | null>(null);
  const notesRequestIdRef = useRef(0);

  useEffect(() => {
    let active = true;
    const requestId = ++notesRequestIdRef.current;

    void listNotes(archived)
      .then((result) => {
        if (!active || requestId !== notesRequestIdRef.current) return;
        setNotes(result.notes);
        setUserId(result.userId);
        setLoadError(result.error);
        setLoadedArchive(archived);
        if (archived) {
          setLegacyNotes(null);
          setMigrationError(null);
        } else if (
          !archived &&
          result.userId &&
          migrationCheckedUserIdRef.current !== result.userId
        ) {
          migrationCheckedUserIdRef.current = result.userId;
          const legacy = getPendingLegacyNotes(result.userId);
          if (legacy.error) {
            setMigrationError(legacy.error);
          } else if (legacy.notes.length > 0) {
            setLegacyNotes(legacy.notes);
          }
        }
      })
      .catch((error: unknown) => {
        console.error("Could not load notes:", error);
        if (active && requestId === notesRequestIdRef.current) {
          setLoadError("Could not load notes. Please try again.");
          setLoadedArchive(archived);
        }
      })
      .finally(() => {
        if (active && requestId === notesRequestIdRef.current) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [archived]);

  useEffect(() => {
    if (archived) return;

    const handleNoteCreated = (event: Event) => {
      if (!(event instanceof CustomEvent) || !isNote(event.detail)) return;
      const createdNote = event.detail;
      notesRequestIdRef.current += 1;
      setNotes((current) =>
        [
          ...current.filter((note) => note.id !== createdNote.id),
          createdNote,
        ].sort(
          (first, second) =>
            Number(second.isPinned) - Number(first.isPinned) ||
            new Date(second.updatedAt).getTime() -
              new Date(first.updatedAt).getTime(),
        ),
      );
      setLoadError(null);
      setLoadedArchive(false);
      setLoading(false);
    };

    window.addEventListener("supasight:note-created", handleNoteCreated);
    return () =>
      window.removeEventListener("supasight:note-created", handleNoteCreated);
  }, [archived]);

  async function reloadNotes() {
    const requestId = ++notesRequestIdRef.current;
    try {
      const result = await listNotes(archived);
      if (requestId !== notesRequestIdRef.current) return;
      setNotes(result.notes);
      setLoadError(result.error);
    } catch (error: unknown) {
      if (requestId !== notesRequestIdRef.current) return;
      console.error("Could not reload notes:", error);
      setLoadError("Could not reload notes. Please try again.");
    }
  }

  async function handleImportLegacyNotes() {
    if (!userId || !legacyNotes || isMigrating) return;

    setMigrationError(null);
    setIsMigrating(true);
    try {
      for (let index = 0; index < legacyNotes.length; index += 20) {
        const result = await importLegacyNotes(legacyNotes.slice(index, index + 20));
        if (result.error) {
          setMigrationError(result.error);
          return;
        }
      }

      const cleanupError = completeLegacyNotesMigration(userId);
      setLegacyNotes(null);
      setMigrationError(cleanupError);
      notify(
        "Notes imported",
        `${legacyNotes.length} browser-saved note${legacyNotes.length === 1 ? "" : "s"} added to your account.`,
      );
      await reloadNotes();
    } catch (migrationFailure: unknown) {
      console.error("Could not import browser-saved notes:", migrationFailure);
      setMigrationError("Could not import saved notes. Please try again.");
    } finally {
      setIsMigrating(false);
    }
  }

  return {
    notes,
    setNotes,
    loading,
    loadedArchive,
    loadError,
    legacyNotes,
    setLegacyNotes,
    migrationError,
    isMigrating,
    reloadNotes,
    handleImportLegacyNotes,
    isLoading: loading || loadedArchive !== archived,
  };
}
