"use client";

import Link from "next/link";
import { Archive, Grid2x2, Search, SquareText } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function ProjectNavigation({
  showSearch = true,
  onNavigate,
}: {
  showSearch?: boolean;
  onNavigate?: () => void;
} = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchValue = searchParams.get("q") ?? "";
  const [draft, setDraft] = useState<{
    query: string;
    source: string;
  } | null>(null);
  const query = draft?.source === searchValue ? draft.query : searchValue;
  const showingArchive = searchParams.get("view") === "archive";
  const showingNotes = searchParams.get("view") === "notes";

  useEffect(() => {
    const normalizedQuery = query.trim();
    if (normalizedQuery === searchValue) return;

    const timeout = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (normalizedQuery) {
        params.set("q", normalizedQuery);
      } else {
        params.delete("q");
      }

      const queryString = params.toString();
      router.replace(queryString ? `${pathname}?${queryString}` : pathname, {
        scroll: false,
      });
    }, 200);

    return () => clearTimeout(timeout);
  }, [pathname, query, router, searchParams, searchValue]);

  const projectsHref = searchValue
    ? `/projects?q=${encodeURIComponent(searchValue)}`
    : "/projects";
  const archiveHref = searchValue
    ? `/projects?view=archive&q=${encodeURIComponent(searchValue)}`
    : "/projects?view=archive";

  return (
    <>
      <nav aria-label="Project navigation" className="flex flex-col gap-1">
        {showSearch && (
          <label className="flex h-7 w-full items-center gap-1 rounded-md bg-black/10 px-2 text-white transition focus-within:bg-black/10 focus-within:ring-2 focus-within:ring-black/20">
            <Search
              size={14}
              className="shrink-0 text-black/40"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(event) =>
                setDraft({ query: event.target.value, source: searchValue })
              }
              aria-label="Search projects"
              placeholder="Search projects..."
              autoComplete="off"
              className="h-full w-full bg-transparent text-xs font-medium text-black placeholder:text-zinc-400 focus:outline-none"
            />
          </label>
        )}
        <Link
          href={projectsHref}
          onClick={onNavigate}
          aria-current={!showingArchive && !showingNotes ? "page" : undefined}
          aria-label="All projects"
          className={`flex h-8 items-center justify-center gap-2 rounded-md px-2 text-xs font-semibold text-black md:justify-start md:px-2.5 ${
            !showingArchive && !showingNotes
              ? "bg-black/10"
              : "hover:bg-black/10"
          }`}
        >
          <Grid2x2 size={14} aria-hidden="true" />
          <span className="hidden md:inline">All Projects</span>
        </Link>
        <Link
          href={archiveHref}
          onClick={onNavigate}
          aria-current={showingArchive ? "page" : undefined}
          aria-label="Archive"
          className={`flex h-8 items-center justify-center gap-2 rounded-md px-2 text-xs font-semibold md:justify-start md:px-2.5 ${
            showingArchive
              ? "bg-black/10 text-black"
              : "text-black/45 hover:bg-black/10 hover:text-black"
          }`}
        >
          <Archive size={14} aria-hidden="true" />
          <span className="hidden md:inline">Archive</span>
        </Link>
        <Link
          href="/projects?view=notes"
          onClick={onNavigate}
          aria-current={showingNotes ? "page" : undefined}
          aria-label="Notes"
          className={`flex h-8 items-center justify-center gap-2 rounded-md px-2 text-xs font-semibold md:justify-start md:px-2.5 ${
            showingNotes
              ? "bg-black/10 text-black"
              : "text-black/45 hover:bg-black/10 hover:text-black"
          }`}
        >
          <SquareText size={14} aria-hidden="true" />
          <span className="hidden md:inline">Notes</span>
        </Link>
      </nav>
    </>
  );
}
