"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type Note = {
  id: string;
  title: string;
  content: string;
  isPinned: boolean;
  isArchived: boolean;
  updatedAt: string;
};

export type NoteShareMode = "private" | "everyone" | "specific";
export type NoteMenuAction =
  | "pin"
  | "unpin"
  | "duplicate"
  | "archive"
  | "unarchive"
  | "delete";

type NoteRow = {
  id: string;
  title: string;
  content: string;
  is_pinned: boolean;
  archived_at: string | null;
  updated_at: string;
};

function isNoteId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

function isNoteShareMode(value: unknown): value is NoteShareMode {
  return value === "private" || value === "everyone" || value === "specific";
}

function getNoteErrorMessage(code: string, message: string) {
  if (["42P01", "PGRST205", "42703", "PGRST204", "42883", "PGRST202"].includes(code)) {
    return "Notes are not set up. Run supabase/migrations/20261212190500_notes.sql in your Supabase SQL Editor.";
  }
  if (code === "42501") {
    return "You do not have permission to access this note.";
  }
  return message;
}

function mapNote(row: NoteRow): Note {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    isPinned: row.is_pinned,
    isArchived: row.archived_at !== null,
    updatedAt: row.updated_at,
  };
}

export async function listNotes(archived = false): Promise<{
  notes: Note[];
  userId: string | null;
  error: string | null;
}> {
  if (typeof archived !== "boolean") {
    return { notes: [], userId: null, error: "The notes view is invalid." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return {
      notes: [],
      userId: null,
      error: `Could not verify your account: ${authError.message}`,
    };
  }
  if (!user) {
    return {
      notes: [],
      userId: null,
      error: "Please sign in again to view your notes.",
    };
  }

  let query = supabase
    .from("notes")
    .select("id, title, content, is_pinned, archived_at, updated_at")
    .eq("user_id", user.id)
    .order("is_pinned", { ascending: false })
    .order("updated_at", { ascending: false });

  query = archived
    ? query.not("archived_at", "is", null)
    : query.is("archived_at", null);

  const { data, error } = await query.returns<NoteRow[]>();
  if (error) {
    console.error("Could not load notes:", error);
    return {
      notes: [],
      userId: user.id,
      error: `Could not load notes: ${getNoteErrorMessage(error.code, error.message)}`,
    };
  }

  return { notes: (data ?? []).map(mapNote), userId: user.id, error: null };
}

export async function createNote(
  title: string,
  content: string,
): Promise<{ note: Note | null; error: string | null }> {
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.trim().length > 120 ||
    typeof content !== "string"
  ) {
    return { note: null, error: "Enter a title of 120 characters or fewer." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return {
      note: null,
      error: `Could not verify your account: ${authError.message}`,
    };
  }
  if (!user) {
    return { note: null, error: "Please sign in again before creating a note." };
  }

  const { data, error } = await supabase
    .from("notes")
    .insert({ user_id: user.id, title: title.trim(), content })
    .select("id, title, content, is_pinned, archived_at, updated_at")
    .returns<NoteRow[]>()
    .single();

  if (error) {
    console.error("Could not create note:", error);
    return {
      note: null,
      error: `Could not create note: ${getNoteErrorMessage(error.code, error.message)}`,
    };
  }

  revalidatePath("/projects");
  return { note: mapNote(data), error: null };
}

export async function updateNote(
  noteId: string,
  title: string,
  content: string,
): Promise<{ note: Note | null; error: string | null }> {
  if (!isNoteId(noteId)) {
    return { note: null, error: "This note link is invalid." };
  }
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.trim().length > 120 ||
    typeof content !== "string"
  ) {
    return { note: null, error: "Enter a title of 120 characters or fewer." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return {
      note: null,
      error: `Could not verify your account: ${authError.message}`,
    };
  }
  if (!user) {
    return { note: null, error: "Please sign in again before editing a note." };
  }

  const { data, error } = await supabase
    .from("notes")
    .update({
      title: title.trim(),
      content,
      updated_at: new Date().toISOString(),
    })
    .eq("id", noteId)
    .eq("user_id", user.id)
    .select("id, title, content, is_pinned, archived_at, updated_at")
    .returns<NoteRow[]>()
    .maybeSingle();

  if (error) {
    console.error("Could not update note:", error);
    return {
      note: null,
      error: `Could not update note: ${getNoteErrorMessage(error.code, error.message)}`,
    };
  }
  if (!data) {
    return {
      note: null,
      error: "This note could not be found or you do not have access.",
    };
  }

  revalidatePath("/projects");
  revalidatePath(`/notes/${noteId}`);
  return { note: mapNote(data), error: null };
}

export async function performNoteMenuAction(
  noteId: string,
  action: NoteMenuAction,
): Promise<{ error: string | null; isPinned?: boolean }> {
  if (!isNoteId(noteId)) {
    return { error: "This note link is invalid." };
  }
  if (
    !["pin", "unpin", "duplicate", "archive", "unarchive", "delete"].includes(
      action,
    )
  ) {
    return { error: "That note action is not supported." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return { error: `Could not verify your account: ${authError.message}` };
  }
  if (!user) {
    return { error: "Please sign in again before managing this note." };
  }

  if (action === "duplicate") {
    const { data: original, error: readError } = await supabase
      .from("notes")
      .select("title, content")
      .eq("id", noteId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (readError) {
      console.error("Could not load note to duplicate:", readError);
      return {
        error: `Could not duplicate note: ${getNoteErrorMessage(readError.code, readError.message)}`,
      };
    }
    if (!original) {
      return {
        error: "This note could not be found or you do not have access.",
      };
    }

    const suffix = " (copy)";
    const { error } = await supabase.from("notes").insert({
      user_id: user.id,
      title: `${original.title.slice(0, 120 - suffix.length)}${suffix}`,
      content: original.content,
    });

    if (error) {
      console.error("Could not duplicate note:", error);
      return {
        error: `Could not duplicate note: ${getNoteErrorMessage(error.code, error.message)}`,
      };
    }

    revalidatePath("/projects");
    return { error: null };
  }

  if (action === "delete") {
    const { data: deleted, error } = await supabase
      .from("notes")
      .delete()
      .eq("id", noteId)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Could not delete note:", error);
      return {
        error: `Could not delete note: ${getNoteErrorMessage(error.code, error.message)}`,
      };
    }
    if (!deleted) {
      return {
        error: "This note could not be found or you do not have access.",
      };
    }

    revalidatePath("/projects");
    revalidatePath(`/notes/${noteId}`);
    return { error: null };
  }

  const values =
    action === "pin"
      ? { is_pinned: true }
      : action === "unpin"
        ? { is_pinned: false }
        : action === "archive"
          ? { archived_at: new Date().toISOString() }
          : { archived_at: null };

  const { data, error } = await supabase
    .from("notes")
    .update(values)
    .eq("id", noteId)
    .eq("user_id", user.id)
    .select("is_pinned")
    .maybeSingle();

  if (error) {
    console.error(`Could not ${action} note:`, error);
    return {
      error: `Could not ${action} note: ${getNoteErrorMessage(error.code, error.message)}`,
    };
  }
  if (!data) {
    return {
      error: "This note could not be found or you do not have access.",
    };
  }

  revalidatePath("/projects");
  return { error: null, isPinned: data.is_pinned };
}

export async function getNoteSharingSettings(noteId: string): Promise<
  | { error: null; mode: NoteShareMode; emails: string[] }
  | { error: string }
> {
  if (!isNoteId(noteId)) return { error: "This note link is invalid." };

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return { error: `Could not verify your account: ${authError.message}` };
  }
  if (!user) {
    return { error: "Please sign in again before changing note sharing." };
  }

  const { data: note, error: noteError } = await supabase
    .from("notes")
    .select("share_mode")
    .eq("id", noteId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (noteError) {
    console.error("Could not load note sharing settings:", noteError);
    return {
      error: `Could not load sharing settings: ${getNoteErrorMessage(noteError.code, noteError.message)}`,
    };
  }
  if (!note) {
    return {
      error: "This note could not be found or you do not have permission to share it.",
    };
  }
  if (!isNoteShareMode(note.share_mode)) {
    return { error: "This note has an unsupported sharing setting." };
  }

  const { data: shares, error: sharesError } = await supabase
    .from("note_shares")
    .select("email")
    .eq("note_id", noteId)
    .eq("owner_id", user.id)
    .order("email");

  if (sharesError) {
    console.error("Could not load note share emails:", sharesError);
    return {
      error: `Could not load sharing settings: ${getNoteErrorMessage(sharesError.code, sharesError.message)}`,
    };
  }

  return {
    error: null,
    mode: note.share_mode,
    emails: (shares ?? []).map(({ email }) => email),
  };
}

export async function saveNoteSharingSettings(
  noteId: string,
  mode: NoteShareMode,
  emails: string[],
): Promise<{ error: string | null }> {
  if (!isNoteId(noteId)) return { error: "This note link is invalid." };
  if (!isNoteShareMode(mode)) return { error: "Choose a valid sharing option." };
  if (!Array.isArray(emails) || emails.some((email) => typeof email !== "string")) {
    return { error: "The email list is invalid." };
  }

  const normalizedEmails = [
    ...new Set(emails.map((email) => email.trim().toLowerCase())),
  ];
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (
    mode === "specific" &&
    (normalizedEmails.length === 0 ||
      normalizedEmails.length > 50 ||
      normalizedEmails.some(
        (email) => email.length > 254 || !emailPattern.test(email),
      ))
  ) {
    return {
      error:
        normalizedEmails.length > 50
          ? "A note can be shared with at most 50 email addresses."
          : "Add at least one valid email address.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return { error: `Could not verify your account: ${authError.message}` };
  }
  if (!user) {
    return { error: "Please sign in again before changing note sharing." };
  }

  const { error } = await supabase.rpc("set_note_sharing", {
    target_note_id: noteId,
    target_share_mode: mode,
    target_emails: mode === "specific" ? normalizedEmails : [],
  });

  if (error) {
    console.error("Could not save note sharing settings:", error);
    return {
      error: `Could not save sharing settings: ${getNoteErrorMessage(error.code, error.message)}`,
    };
  }

  revalidatePath("/projects");
  revalidatePath(`/notes/${noteId}`);
  return { error: null };
}

export async function importLegacyNotes(
  legacyNotes: Array<{
    id: string;
    title: string;
    content: string;
    updatedAt: string;
  }>,
): Promise<{ error: string | null }> {
  if (
    !Array.isArray(legacyNotes) ||
    legacyNotes.length > 20 ||
    legacyNotes.some(
      (note) =>
        !note ||
        !isNoteId(note.id) ||
        typeof note.title !== "string" ||
        note.title.trim().length === 0 ||
        note.title.trim().length > 120 ||
        typeof note.content !== "string" ||
        typeof note.updatedAt !== "string" ||
        Number.isNaN(Date.parse(note.updatedAt)),
    )
  ) {
    return { error: "The saved notes could not be imported because their data is invalid." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return { error: `Could not verify your account: ${authError.message}` };
  }
  if (!user) {
    return { error: "Please sign in again before importing your notes." };
  }

  if (legacyNotes.length === 0) return { error: null };

  const rows = legacyNotes.map((note) => ({
    id: note.id,
    user_id: user.id,
    title: note.title.trim(),
    content: note.content,
    updated_at: note.updatedAt,
  }));
  const { error } = await supabase
    .from("notes")
    .upsert(rows, { onConflict: "id", ignoreDuplicates: true });

  if (error) {
    console.error("Could not import legacy notes:", error);
    return {
      error: `Could not import saved notes: ${getNoteErrorMessage(error.code, error.message)}`,
    };
  }

  revalidatePath("/projects");
  return { error: null };
}
