import { ChevronDown, Command } from "lucide-react";
import { Suspense } from "react";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../auth/actions";
import ProjectCard, { type WorkProject } from "../components/ProjectCard";
import ProfileAvatar from "../components/profile-avatar";
import CreateProjectButton from "./CreateProjectButton";
import CreateNoteButton from "./CreateNoteButton";
import NotesContent from "./NotesContent";
import ProfileSettings from "./ProfileSettings";
import ProjectNavigation from "./ProjectNavigation";

type Project = WorkProject;
type ProjectRow = {
  id: string;
  user_id: string;
  title: string;
  last_viewed_at: string | null;
  is_pinned: boolean;
  archived_at: string | null;
};

function formatLastViewed(value: string | null) {
  if (!value) return "Not viewed yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not viewed yet";

  return ` ${date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  })}`;
}

function getProjectLoadErrorMessage(code: string, message: string) {
  if (code === "42P01" || code === "PGRST205") {
    return "The projects table is missing. Run supabase/projects.sql in your Supabase SQL Editor.";
  }
  if (code === "42703" || code === "PGRST204") {
    return "A project column is missing. Run the updated supabase/projects.sql in your Supabase SQL Editor.";
  }
  if (code === "42501") {
    return "Project permissions are not configured. Re-run supabase/projects.sql in your Supabase SQL Editor.";
  }

  return message;
}

async function ProjectsContent({
  searchParams,
}: {
  searchParams: PageProps<"/projects">["searchParams"];
}) {
  await io();
  const { view, q } = await searchParams;
  if (view === "notes") return <NotesContent />;

  const showingArchive = view === "archive";
  const searchQuery = typeof q === "string" ? q.trim() : "";
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    const message = authError
      ? `Could not verify your account: ${authError.message}`
      : "Please sign in again to view projects.";
    return (
      <div className="flex max-w-80 flex-col items-center text-center">
        <h1 className="text-sm font-semibold">Couldn&apos;t load projects</h1>
        <p role="alert" className="mt-2 text-xs leading-5 text-red-600">
          {message}
        </p>
      </div>
    );
  }

  let projectsQuery = supabase
    .from("projects")
    .select("id, user_id, title, last_viewed_at, is_pinned, archived_at")
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });

  projectsQuery = showingArchive
    ? projectsQuery.not("archived_at", "is", null)
    : projectsQuery.is("archived_at", null);

  const { data, error } = await projectsQuery.returns<ProjectRow[]>();

  const allProjects: Project[] = (data ?? []).map((project) => ({
    id: project.id,
    isOwner: project.user_id === user.id,
    title: project.title,
    lastViewed: formatLastViewed(project.last_viewed_at),
    isPinned: project.is_pinned,
    isArchived: project.archived_at !== null,
  }));
  const projects = searchQuery
    ? allProjects.filter((project) =>
        project.title.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : allProjects;

  return error ? (
    <div className="flex max-w-80 flex-col items-center text-center">
      <h1 className="text-sm font-semibold">Couldn&apos;t load projects</h1>
      <p role="alert" className="mt-2 font-semibold text-xs leading-5 text-red-600">
        {getProjectLoadErrorMessage(error.code, error.message)}
      </p>
    </div>
  ) : projects.length === 0 ? (
    <div className="flex max-w-64 flex-col items-center text-center">
      <h1 className="text-sm font-semibold">
        {searchQuery && allProjects.length > 0
          ? `No projects match “${searchQuery}”.`
          : showingArchive
            ? "You don’t have any archived projects."
            : "You haven’t created any projects yet."}
      </h1>
      {!showingArchive && allProjects.length === 0 && (
        <div className="mt-4">
          <CreateProjectButton />
        </div>
      )}
    </div>
  ) : (
    <section className="w-full  self-start">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-sm bg-white font-semibold">
          {showingArchive ? "Archive" : "All projects"}
        </h1>
      </div>
      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {projects.map((project) => (
          <ProjectCard
            key={`${project.id}:${project.title}:${project.isPinned}:${project.isArchived}`}
            {...project}
          />
        ))}
      </div>
    </section>
  );
}

function ProjectsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading projects"
      className="w-full self-start"
    >
      <span className="sr-only">Loading projects</span>
      <div
        aria-hidden="true"
        className="mb-6 flex animate-pulse items-center justify-between"
      >
        <div className="h-4 w-20 rounded bg-black/10" />
        <div className="h-7 w-24 rounded-full bg-black/10" />
      </div>
      <div
        aria-hidden="true"
        className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
      >
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="animate-pulse">
            <div className="aspect-[4/5] w-full rounded-sm bg-black/5" />
            <div className="mt-4 h-3 w-2/3 rounded bg-black/10" />
            <div className="mt-2 h-2 w-1/2 rounded bg-black/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

async function ProjectsPageContent({
  searchParams,
}: {
  searchParams: PageProps<"/projects">["searchParams"];
}) {
  const { view } = await searchParams;
  if (view === "settings") return <ProfileSettings />;

  return (
    <main className="flex min-h-screen w-full bg-white font-sans text-black">
      <aside className="sticky top-0 flex h-screen w-16 shrink-0 flex-col border-r border-black/10 bg-white p-3 md:w-70 md:p-4">
        <div className="flex items-center mb-2 gap-1">
          <CreateProjectButton iconOnly />
          <CreateNoteButton />
        </div>

        <div className="mt-4">
          <h2 className="mb-4 uppercase  hidden text-[11px] font-semibold font-mono text-black/50 md:block">
            Projects
          </h2>

          <Suspense
            fallback={
              <div aria-hidden="true" className="flex flex-col gap-1">
                <div className="h-8 animate-pulse rounded-md bg-black/10" />
                <div className="h-8 animate-pulse rounded-md bg-black/10" />
                <div className="h-8 animate-pulse rounded-md bg-black/5" />
              </div>
            }
          >
            <ProjectNavigation />
          </Suspense>
        </div>

        <div className="mt-auto flex h-10  items-center justify-between">
          <div>
            <button className="flex hover:bg-black/10 p-1 h-7  flex items-center justify-center rounded-lg text-black/60 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40">
              <span className="w-5 h-5">
                <ProfileAvatar />
              </span>

              <ChevronDown size={15} className="ml-0.5" />
            </button>
          </div>
          <div className="flex gap-1 items-center">
            <button className="flex bg-black/10 p-1 h-7 w-7 flex items-center justify-center rounded-md text-black/60 transition hover:bg-black/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40">
              <Command size={14} />
            </button>

            <form action={signOut}>
              <button
                type="submit"
                aria-label="Sign out"
                title="Sign out"
                className="flex bg-black/10 p-1 h-7 w-7 flex items-center justify-center rounded-md text-black/60 transition hover:bg-black/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40"
              >
                <svg
                  width="80%"
                  height="80%"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M16 17L21 12M21 12L16 7M21 12H9M12 17C12 17.93 12 18.395 11.8978 18.7765C11.6204 19.8117 10.8117 20.6204 9.77646 20.8978C9.39496 21 8.92997 21 8 21H7.5C6.10218 21 5.40326 21 4.85195 20.7716C4.11687 20.4672 3.53284 19.8831 3.22836 19.1481C3 18.5967 3 17.8978 3 16.5V7.5C3 6.10217 3 5.40326 3.22836 4.85195C3.53284 4.11687 4.11687 3.53284 4.85195 3.22836C5.40326 3 6.10218 3 7.5 3H8C8.92997 3 9.39496 3 9.77646 3.10222C10.8117 3.37962 11.6204 4.18827 11.8978 5.22354C12 5.60504 12 6.07003 12 7"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </button>{" "}
            </form>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 items-center justify-center px-6 py-12">
        <Suspense fallback={<ProjectsSkeleton />}>
          <ProjectsContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

export default function ProjectsPage({
  searchParams,
}: PageProps<"/projects">) {
  return (
    <Suspense
      fallback={<div aria-hidden="true" className="min-h-screen w-full bg-white" />}
    >
      <ProjectsPageContent searchParams={searchParams} />
    </Suspense>
  );
}
