import { Suspense } from "react";
import { io } from "next/cache";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../auth/actions";
import ProjectCard, { type WorkProject } from "../components/ProjectCard";
import ProfileAvatar from "../components/profile-avatar";
import CreateProjectButton from "./CreateProjectButton";
import CreateNoteButton from "./CreateNoteButton";
import NotesContent from "./NotesContent";
import ProjectsSkeleton from "./ProjectsSkeleton";
import ProjectNavigation from "./ProjectNavigation";
import NotificationPanel from "./NotificationPanel";
import { createPageMetadata } from "../metadata";
import ProfileButton from "./ProfileButton";
import ProjectSortMenu, { type ProjectSort } from "./ProjectSortMenu";

type Project = WorkProject;
type ProjectRow = {
  id: string;
  user_id: string;
  title: string;
  last_viewed_at: string | null;
  created_at: string;
  is_pinned: boolean;
  archived_at: string | null;
  project_canvas_states: { updated_at: string }[];
};

export async function generateMetadata({
  searchParams,
}: PageProps<"/projects">) {
  const { view } = await searchParams;
  const title =
    view === "notes"
      ? "Notes"
      : view === "archive"
        ? "Archive"
        : "Projects";

  return createPageMetadata(
    title,
    "Manage your Supasight projects, notes, and shared workspaces.",
    true,
  );
}

async function MetadataRuntimeMarker() {
  await connection();
  return null;
}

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
  const { view, q, sort } = await searchParams;
  if (view === "notes") return <NotesContent />;

  const showingArchive = view === "archive";
  const searchQuery = typeof q === "string" ? q.trim() : "";
  const sortValue: ProjectSort =
    sort === "last_edited" ||
    sort === "alphabetical" ||
    sort === "date_created"
      ? sort
      : "last_viewed";
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;

  if (authError || !userId) {
    const message = authError
      ? `Could not verify your account: ${authError.message}`
      : "Please sign in again to view projects.";
    return (
      <div className="flex max-w-80 flex-col items-center text-center">
        <h1 className="text-sm font-semibold">Couldn&apos;t load projects</h1>
        <p role="alert" className="mt-2 font-semibold text-xs leading-5 text-red-600">
          {message}
        </p>
      </div>
    );
  }

  // Projects shared with "everyone" stay reachable by link, but only projects
  // the user owns or was invited to belong in their list. Invite rows are only
  // visible to the owner and the invited email, so a visible row means "shared
  // with me".
  let projectsQuery = supabase
    .from("projects")
    .select(
      "id, user_id, title, last_viewed_at, created_at, is_pinned, archived_at, project_canvas_states(updated_at), project_shares(project_id)",
    )
    .or(`user_id.eq.${userId},project_shares.not.is.null`)
    .order("last_viewed_at", { ascending: false, nullsFirst: false })
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });

  projectsQuery = showingArchive
    ? projectsQuery.not("archived_at", "is", null)
    : projectsQuery.is("archived_at", null);

  const { data, error } = await projectsQuery.returns<ProjectRow[]>();

  const allProjects: Project[] = (data ?? []).map((project) => ({
    id: project.id,
    isOwner: project.user_id === userId,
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
  const sortedProjects = [...projects].sort((a, b) => {
    const pinnedDifference = Number(b.isPinned) - Number(a.isPinned);
    if (pinnedDifference !== 0) return pinnedDifference;

    const aRow = (data ?? []).find((project) => project.id === a.id);
    const bRow = (data ?? []).find((project) => project.id === b.id);

    if (sortValue === "alphabetical") {
      return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
    }

    if (sortValue === "last_edited") {
      const getEditedAt = (row: ProjectRow | undefined) =>
        row?.project_canvas_states?.[0]?.updated_at ?? row?.created_at ?? "";
      return getEditedAt(bRow).localeCompare(getEditedAt(aRow));
    }

    if (sortValue === "date_created") {
      return (bRow?.created_at ?? "").localeCompare(aRow?.created_at ?? "");
    }

    const getViewedAt = (row: ProjectRow | undefined) =>
      row?.last_viewed_at ?? "";
    const aViewed = getViewedAt(aRow);
    const bViewed = getViewedAt(bRow);
    if (!aViewed && bViewed) return 1;
    if (aViewed && !bViewed) return -1;
    return bViewed.localeCompare(aViewed);
  });

  if (showingArchive) {
    return error ? (
      <div className="flex max-w-80 flex-col items-center text-center">
        <h1 className="text-sm font-semibold">Couldn&apos;t load projects</h1>
        <p
          role="alert"
          className="mt-2 font-semibold text-xs leading-5 text-red-600"
        >
          {getProjectLoadErrorMessage(error.code, error.message)}
        </p>
      </div>
    ) : projects.length === 0 ? (
      <NotesContent archived />
    ) : (
      <section className="w-full self-start">
        <header className="mb-6">
          <h1 className="text-sm bg-white font-semibold">Archive</h1>
        </header>
        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {sortedProjects.map((project) => (
            <ProjectCard
              key={`${project.id}:${project.title}:${project.isPinned}:${project.isArchived}`}
              {...project}
            />
          ))}
        </div>
        <div className="mt-8 border-t border-black/10 pt-6">
          <NotesContent archived archivedProjectCount={projects.length} />
        </div>
      </section>
    );
  }

  return error ? (
    <div className="flex max-w-80 flex-col items-center text-center">
      <h1 className="text-sm font-semibold">Couldn&apos;t load projects</h1>
      <p
        role="alert"
        className="mt-2 font-semibold text-xs leading-5 text-red-600"
      >
        {getProjectLoadErrorMessage(error.code, error.message)}
      </p>
    </div>
  ) : projects.length === 0 ? (
    <div className="flex max-w-64 flex-col items-center text-center">
      <h1 className="text-sm font-semibold">
        {searchQuery && allProjects.length > 0
          ? `No projects match “${searchQuery}”.`
          : "You haven’t created any projects yet."}
      </h1>
      {!showingArchive && allProjects.length === 0 && (
        <div className="mt-2 -z-">
          <CreateProjectButton iconOnly />
        </div>
      )}
    </div>
  ) : (
    <section className="w-full  self-start">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-sm bg-white font-semibold">All Projects</h1>
        <div className="flex gap-1">
          <ProjectSortMenu value={sortValue} />
          <CreateProjectButton iconOnly />
        </div>
      </div>
      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {sortedProjects.map((project) => (
          <ProjectCard
            key={`${project.id}:${project.title}:${project.isPinned}:${project.isArchived}`}
            {...project}
          />
        ))}
      </div>
    </section>
  );
}

function ProjectsPageContent({
  searchParams,
}: {
  searchParams: PageProps<"/projects">["searchParams"];
}) {
  return (
    <main className="flex min-h-screen w-full bg-white font-sans text-black">
      <aside className="sticky top-0 flex h-screen w-16 shrink-0 flex-col border-r border-black/10 bg-white p-3 md:w-70 md:p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center w-8 gap-2">
            <ProfileAvatar />
          </div>
          <div className="flex items-center mb-2 gap-1">
            <CreateProjectButton iconOnly />
            <CreateNoteButton />
          </div>
        </div>

        <div className="mt-8">
          <h2 className="mb-4 uppercase  hidden text-[11px] font-semibold font-mono text-black/50 md:block">
            Your Projects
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
        <NotificationPanel />

        <div className="mt-auto flex h-10  items-center justify-between">
          <ProfileButton />
          <div className="flex gap-1 rounded-full items-center">
            <form action={signOut}>
              <button
                type="submit"
                aria-label="Sign out"
                title="Sign out"
                className="flex bg-black/10 p-1 h-7 w-7 flex items-center justify-center rounded-md  transition hover:bg-black/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  x="0px"
                  y="0px"
                  width="16px"
                  height="16px"
                  viewBox="0 0 18 18"
                >
                  <path
                    d="M11.75,5.75V3.25c0-.552-.448-1-1-1H4.25c-.552,0-1,.448-1,1V14.75c0,.552,.448,1,1,1h6.5c.552,0,1-.448,1-1v-2.5"
                    fill="none"
                    stroke="#666"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.5"
                  ></path>
                  <polyline
                    points="14.5 6.25 17.25 9 14.5 11.75"
                    fill="none"
                    stroke="#666"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.5"
                    data-color="color-2"
                  ></polyline>
                  <line
                    x1="17.25"
                    y1="9"
                    x2="11.25"
                    y2="9"
                    fill="none"
                    stroke="#666"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.5"
                    data-color="color-2"
                  ></line>
                  <path
                    d="M3.457,2.648l3.321,2.059c.294,.182,.473,.504,.473,.85v6.887c0,.346-.179,.667-.473,.85l-3.322,2.06"
                    fill="none"
                    stroke="#666"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.5"
                  ></path>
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

export default function ProjectsPage({ searchParams }: PageProps<"/projects">) {
  return (
    <>
      <Suspense fallback={null}>
        <MetadataRuntimeMarker />
      </Suspense>
      <Suspense
        fallback={
          <div aria-hidden="true" className="min-h-screen w-full bg-white" />
        }
      >
        <ProjectsPageContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
