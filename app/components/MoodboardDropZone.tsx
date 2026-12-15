"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  ClipboardPaste,
  LoaderCircle,
  LogOut,
  Plus,
  Repeat,
  X,
} from "lucide-react";
import { FaInstagramSquare } from "react-icons/fa";
import {
  FaFlickr,
  FaSquareBehance,
  FaSquareDribbble,
  FaSquareFacebook,
  FaSquarePinterest,
  FaSquareReddit,
  FaSquareThreads,
  FaSquareTumblr,
  FaSquareXTwitter,
} from "react-icons/fa6";

const SOURCES = [
  FaSquarePinterest,
  FaInstagramSquare,
  FaSquareBehance,
  FaSquareXTwitter,
  FaSquareThreads,
  FaSquareFacebook,
  FaSquareReddit,
  FaFlickr,
  FaSquareTumblr,
  FaSquareDribbble,
];

const SignInIcon = ({ size = 12 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M6 17C6 17.93 6 18.395 6.10222 18.7765C6.37962 19.8117 7.18827 20.6204 8.22354 20.8978C8.60504 21 9.07003 21 10 21H16.2C17.8802 21 18.7202 21 19.362 20.673C19.9265 20.3854 20.3854 19.9265 20.673 19.362C21 18.7202 21 17.8802 21 16.2V7.8C21 6.11984 21 5.27976 20.673 4.63803C20.3854 4.07354 19.9265 3.6146 19.362 3.32698C18.7202 3 17.8802 3 16.2 3H10C9.07003 3 8.60504 3 8.22354 3.10222C7.18827 3.37962 6.37962 4.18827 6.10222 5.22354C6 5.60504 6 6.07003 6 7M12 8L16 12M16 12L12 16M16 12H3"
      
    />
  </svg>
);

type Project = { id: string; name: string };
type Auth = "signedOut" | "waiting" | "signedIn";
type SaveStatus = "idle" | "saving" | "saved" | "error";

export default function MoodboardDropZone() {
  const [auth, setAuth] = useState<Auth>("signedOut");
  const [menuOpen, setMenuOpen] = useState(false);
  const [projects, setProjects] = useState<Project[]>([
    { id: "moodboard", name: "Moodboard" },
    { id: "inspiration", name: "Inspiration" },
    { id: "design", name: "Design ideas" },
  ]);
  const [selectedId, setSelectedId] = useState("moodboard");
  const [menuView, setMenuView] = useState<"actions" | "new" | "change">(
    "actions",
  );
  const [newName, setNewName] = useState("");
  const [status, setStatus] = useState<SaveStatus>("idle");

  const [sourceIndex, setSourceIndex] = useState(0);
  const SourceIcon = SOURCES[sourceIndex];

  const containerRef = useRef<HTMLDivElement>(null);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const active = projects.find((p) => p.id === selectedId) ?? projects[0];
  const signedIn = auth === "signedIn";

  const closeMenu = () => {
    setMenuOpen(false);
    setMenuView("actions");
    setNewName("");
  };

  // Simulates the external web sign-in handoff.
  useEffect(() => {
    if (auth !== "waiting") return;
    const timer = setTimeout(() => setAuth("signedIn"), 5000);
    return () => clearTimeout(timer);
  }, [auth]);

  // Rotate the source icons while the square is idle.
  useEffect(() => {
    if (!signedIn || status !== "idle") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(
      () => setSourceIndex((i) => (i + 1) % SOURCES.length),
      1200,
    );
    return () => clearInterval(timer);
  }, [signedIn, status]);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) closeMenu();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu();
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    },
    [],
  );

  const flash = (next: "saved" | "error") => {
    setStatus(next);
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setStatus("idle"), 1500);
  };

  const saveLink = async (text: string) => {
    if (status === "saving") return;

    const url = text.trim().split(/\r?\n/)[0];

    try {
      if (!["http:", "https:"].includes(new URL(url).protocol)) {
        throw new Error("Not a web link");
      }

      if (resetTimer.current) clearTimeout(resetTimer.current);
      setStatus("saving");

      // Keep the spinner up for at least 600ms so a fast save doesn't just flicker.
      const [response] = await Promise.all([
        fetch("/api/bookmarks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url,
            collection: active.name,
            projectId: active.id,
          }),
        }),
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);

      if (!response.ok) throw new Error("Unable to save link");
      flash("saved");
    } catch {
      flash("error");
    }
  };

  const pasteFromClipboard = async () => {
    try {
      await saveLink(await navigator.clipboard.readText());
    } catch {
      flash("error"); // clipboard blocked or unavailable
    }
  };

  const createProject = () => {
    const name = newName.trim();
    if (!name) return;
    const project = { id: crypto.randomUUID(), name };
    setProjects((current) => [...current, project]);
    setSelectedId(project.id);
    closeMenu();
  };

  const logOut = () => {
    closeMenu();
    setStatus("idle");
    setAuth("signedOut");
  };

  const squareLabel =
    status === "saving"
      ? "Saving link"
      : status === "saved"
        ? "Link saved"
        : status === "error"
          ? "Could not save link"
          : "Paste link";

  const row =
    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-black/5";

  return (
    <div ref={containerRef} className="relative inline-block text-black">
      {/* Pill: square pastes, name opens the menu. Dropping or Cmd/Ctrl+V also saves. */}
      <div
        onPaste={(e) =>
          signedIn && void saveLink(e.clipboardData.getData("text/plain"))
        }
        onDragOver={(e) => signedIn && e.preventDefault()}
        onDrop={(e) => {
          if (!signedIn) return;
          e.preventDefault();
          void saveLink(
            e.dataTransfer.getData("text/uri-list") ||
              e.dataTransfer.getData("text/plain"),
          );
        }}
        className="flex h-7 max-w-20 min-w-16 items-center gap-1 rounded-full bg-white p-1 pr-2"
      >
        {signedIn ? (
          <>
            <button
              type="button"
              onClick={() => void pasteFromClipboard()}
              aria-label={squareLabel}
              title={squareLabel}
              className="group flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-black/10 transition hover:bg-black/20 active:scale-90"
            >
              {status === "saving" ? (
                <LoaderCircle size={12} className="animate-spin" />
              ) : status === "saved" ? (
                <Check size={12} className="text-green-600" />
              ) : status === "error" ? (
                <X size={12} className="text-red-500" />
              ) : (
                <>
                  <span className="flex group-hover:hidden group-focus-visible:hidden">
                    <SourceIcon size={15} />
                  </span>
                  <ClipboardPaste
                    size={14}
                    className="hidden group-hover:block group-focus-visible:block"
                  />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => (menuOpen ? closeMenu() : setMenuOpen(true))}
              aria-expanded={menuOpen}
              title={active.name}
              className={`min-w-0 truncate pr-0.5 text-xs ${
                status === "saved"
                  ? "text-green-600"
                  : status === "error"
                    ? "text-red-500"
                    : ""
              }`}
            >
              {status === "saved"
                ? "Saved"
                : status === "error"
                  ? "Failed"
                  : active.name}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setAuth("waiting")}
            disabled={auth === "waiting"}
            className="flex min-w-0 items-center gap-1 text-xs"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-black/10">
              {auth === "waiting" ? (
                <LoaderCircle size={12} className="animate-spin" />
              ) : (
                <SignInIcon />
              )}
            </span>
            <span className="truncate">
              {auth === "waiting" ? "Wait…" : "Sign in"}
            </span>
          </button>
        )}
      </div>

      <span className="sr-only" role="status">
        {status === "idle" ? "" : squareLabel}
      </span>

      {menuOpen && signedIn && (
        <div className="absolute left-1/2 top-full z-50 mt-1.5 w-40 -translate-x-1/2 rounded-xl border border-black/10 bg-white p-1 shadow-xl">
          {menuView === "actions" && (
            <>
              <button
                type="button"
                onClick={() => setMenuView("new")}
                className={row}
              >
                <Plus size={12} />
                New project
              </button>
              <button
                type="button"
                onClick={() => setMenuView("change")}
                className={row}
              >
                <Repeat size={12} />
                Change project
              </button>
              <button type="button" onClick={logOut} className={row}>
                <LogOut size={12} />
                Sign out
              </button>
            </>
          )}

          {menuView === "new" && (
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && createProject()}
              placeholder="Name, then Enter"
              aria-label="New project name"
              maxLength={40}
              className="w-full rounded-md bg-black/5 px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-black/20"
            />
          )}

          {menuView === "change" &&
            projects.map((project) => (
              <button
                key={project.id}
                type="button"
                onClick={() => {
                  setSelectedId(project.id);
                  closeMenu();
                }}
                className={row}
              >
                <span className="flex-1 truncate">{project.name}</span>
                {project.id === active.id && <Check size={15} />}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
