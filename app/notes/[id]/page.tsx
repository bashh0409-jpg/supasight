import Link from "next/link";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type NoteRow = {
  id: string;
  title: string;
  content: string;
};

function isNoteId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function unavailable(message: string) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-4 text-black">
      <div className="max-w-sm text-center">
        <h1 className="text-sm font-semibold">Note unavailable</h1>
        <p role="alert" className="mt-2 text-xs leading-5 text-black/60">
          {message}
        </p>
        <Link
          href="/projects?view=notes"
          className="mt-4 inline-flex rounded-md bg-black px-3 py-2 text-xs font-semibold text-white hover:bg-black/80"
        >
          Go to notes
        </Link>
      </div>
    </main>
  );
}

export default async function SharedNotePage({
  params,
}: PageProps<"/notes/[id]">) {
  await io();
  const { id } = await params;
  if (!isNoteId(id)) return unavailable("This note link is invalid.");

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    return unavailable(`Could not verify your account: ${authError.message}`);
  }
  if (!user) {
    return unavailable("Sign in with an authorized account to view this note.");
  }

  const { data: note, error } = await supabase
    .from("notes")
    .select("id, title, content")
    .eq("id", id)
    .returns<NoteRow[]>()
    .maybeSingle();

  if (error) {
    console.error("Could not load shared note:", error);
    if (["42P01", "PGRST205"].includes(error.code)) {
      return unavailable(
        "Notes are not set up. Run supabase/migrations/20261212190500_notes.sql in your Supabase SQL Editor.",
      );
    }
    return unavailable("Could not load this note. Please try again.");
  }
  if (!note) {
    return unavailable("This note could not be found or you do not have access.");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-4 py-10 text-black">
      <article className="w-full max-w-2xl rounded-2xl border border-black/10 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-black/40">
          Shared note
        </p>
        <h1 className="mt-2 break-words text-xl font-semibold">{note.title}</h1>
        <p className="mt-5 whitespace-pre-wrap break-words text-sm leading-6 text-black/70">
          {note.content || "No content yet"}
        </p>
        <Link
          href="/projects?view=notes"
          className="mt-8 inline-flex rounded-md bg-black/5 px-3 py-2 text-xs font-semibold text-black/70 hover:bg-black/10 hover:text-black"
        >
          Open my notes
        </Link>
      </article>
    </main>
  );
}
