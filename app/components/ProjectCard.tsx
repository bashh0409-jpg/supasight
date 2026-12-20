"use client";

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
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import LogoGradient from "./LogoGradient";
import AnimatedModal from "./AnimatedModal";
import ShareProjectModal from "./ShareProjectModal";
import {
  performProjectMenuAction,
  renameProject,
  type ProjectMenuAction,
} from "@/app/projects/actions";
import { MAX_PROJECT_NAME_LENGTH } from "@/app/projects/constants";
import { createProjectUrl } from "@/app/projects/project-url";
import { useNotifications } from "./NotificationProvider";
import { useProjectTransition } from "./ProjectTransition";

export interface WorkProject {
  id: string;
  title: string;
  lastViewed: string;
  isPinned: boolean;
  isArchived: boolean;
  isOwner: boolean;
}

const ProjectCard = ({
  id,
  title,
  lastViewed,
  isPinned: initialIsPinned,
  isArchived,
  isOwner,
}: WorkProject) => {
  const router = useRouter();
  const { notify } = useNotifications();
  const { showProjectTransition } = useProjectTransition();
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [projectUpdates, setProjectUpdates] = useState<{
    title?: string;
    isPinned?: boolean;
  }>({});
  const [draftTitle, setDraftTitle] = useState(title);
  const [pendingAction, setPendingAction] = useState<
    ProjectMenuAction | "rename" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [menuPlacement, setMenuPlacement] = useState<"above" | "below">(
    "below",
  );
  const [menuMaxHeight, setMenuMaxHeight] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const flyoutRef = useRef<HTMLDivElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const currentTitle = projectUpdates.title ?? title;
  const projectHref = createProjectUrl(currentTitle, id);
  const isPinned = projectUpdates.isPinned ?? initialIsPinned;

  useEffect(() => {
    if (!menuOpen && !renameOpen) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen, renameOpen]);

  useLayoutEffect(() => {
    if (!menuOpen) return;

    const updatePlacement = () => {
      const button = menuButtonRef.current;
      const flyout = flyoutRef.current;
      if (!button || !flyout) return;

      const buttonRect = button.getBoundingClientRect();
      const spaceAbove = Math.max(0, buttonRect.top - 8);
      const spaceBelow = Math.max(0, window.innerHeight - buttonRect.bottom - 8);
      const openAbove =
        spaceBelow < flyout.scrollHeight && spaceAbove > spaceBelow;

      setMenuPlacement(openAbove ? "above" : "below");
      setMenuMaxHeight(openAbove ? spaceAbove : spaceBelow);
    };

    updatePlacement();
    window.addEventListener("resize", updatePlacement);
    window.addEventListener("scroll", updatePlacement, true);

    return () => {
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement, true);
    };
  }, [menuOpen, error]);

  useEffect(() => {
    if (renameOpen) renameInputRef.current?.focus();
  }, [renameOpen]);

  async function handleMenuAction(action: ProjectMenuAction) {
    if (pendingAction) return;
    if (action === "delete" && !window.confirm(`Delete "${currentTitle}"? This cannot be undone.`)) {
      return;
    }

    setError(null);
    setPendingAction(action);
    try {
      const result = await performProjectMenuAction(id, action);
      if (result.error) {
        setError(result.error);
        return;
      }

      if (typeof result.isPinned === "boolean") {
        setProjectUpdates((current) => ({
          ...current,
          isPinned: result.isPinned,
        }));
      }
      const actionNotifications: Record<
        ProjectMenuAction,
        { title: string; message: string }
      > = {
        pin: {
          title: "Project pinned",
          message: `“${currentTitle}” is now pinned.`,
        },
        unpin: {
          title: "Project unpinned",
          message: `“${currentTitle}” is no longer pinned.`,
        },
        duplicate: {
          title: "Project duplicated",
          message: `“${currentTitle}” was duplicated.`,
        },
        archive: {
          title: "Project archived",
          message: `“${currentTitle}” was moved to the archive.`,
        },
        unarchive: {
          title: "Project restored",
          message: `“${currentTitle}” was restored from the archive.`,
        },
        delete: {
          title: "Project deleted",
          message: `“${currentTitle}” was deleted.`,
        },
      };
      const notification = actionNotifications[action];
      notify(notification.title, notification.message);
      setMenuOpen(false);
      router.refresh();
    } catch (actionError) {
      console.error(`Could not ${action} project:`, actionError);
      setError(`Could not ${action} project. Please try again.`);
    } finally {
      setPendingAction(null);
    }
  }

  async function handleCopyProjectLink() {
    setError(null);
    try {
      await navigator.clipboard.writeText(
        new URL(projectHref, window.location.origin).toString(),
      );
      notify("Link copied", "The project link was copied to your clipboard.");
    } catch (copyError) {
      console.error("Could not copy project link:", copyError);
      setError(
        "Could not copy the project link. Check clipboard permissions and try again.",
      );
    }
  }

  async function handleRename(
    event: FormEvent<HTMLFormElement>,
    requestClose: () => void,
  ) {
    event.preventDefault();
    if (pendingAction) return;

    setError(null);
    setPendingAction("rename");
    try {
      const result = await renameProject(id, draftTitle);
      if (result.error || !result.title) {
        setError(result.error ?? "Could not rename project.");
        return;
      }

      const renamedTitle = result.title;
      setProjectUpdates((current) => ({ ...current, title: renamedTitle }));
      notify("Project renamed", `The project is now called “${renamedTitle}”.`);
      requestClose();
      router.refresh();
    } catch (renameError) {
      console.error("Could not rename project:", renameError);
      setError("Could not rename project. Please try again.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <article className="group mb-4 block w-full">
      <Link
        href={projectHref}
        onNavigate={(event) => {
          event.preventDefault();
          showProjectTransition(currentTitle, {
            onCovered: () => router.push(projectHref),
            lastViewed,
            waitForCanvas: true,
          });
        }}
        aria-label={`Open project ${currentTitle}`}
        className="relative block aspect-[4/5] w-full overflow-hidden bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40"
      >
        <div className="h-full w-full flex items-center justify-center bg-neutral-200">
          <LogoGradient
            src="/S.svg"
            colors={["#0014aa", "#b9b9b9", "#1a1a1a", "#3b3b3b", "#0b0b0b"]}
            bands={8}
            amplitude={0.8}
            definition={2}
            size={0.08}
            variant="glass"
            glassVisibility={2}
            glassColorMix={0.75}
          />
        </div>

        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-black/0 transition-colors duration-500 group-hover:bg-white/[0.22]"
        />
      </Link>

      <div className="mt-4 flex items-start justify-between gap-2 text-xs capitalize leading-3 tracking-tight">
        <Link
          href={projectHref}
          onNavigate={(event) => {
            event.preventDefault();
            showProjectTransition(currentTitle, {
              onCovered: () => router.push(projectHref),
              lastViewed,
              waitForCanvas: true,
            });
          }}
          className="flex min-w-0 flex-col gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40"
        >
          <span className="flex items-center gap-1 font-semibold">
            {isPinned && <Pin size={11} aria-label="Pinned" />}
            <span className="truncate">{currentTitle}</span>
          </span>
          <span className="text-[10px] font-bold uppercase text-black/40">
            {lastViewed}
          </span>
        </Link>
        <div ref={menuRef} className="relative -mt-1">
          <button
            ref={menuButtonRef}
            type="button"
            aria-label={`Open actions for ${currentTitle}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => {
              setError(null);
              setMenuOpen((open) => !open);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-md text-black/50 transition hover:bg-black/5 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20"
          >
            <EllipsisVertical size={16} aria-hidden="true" />
          </button>
          {menuOpen && (
            <div
              ref={flyoutRef}
              role="menu"
              aria-label={`Actions for ${currentTitle}`}
              style={
                menuMaxHeight === null
                  ? undefined
                  : { maxHeight: `${menuMaxHeight}px` }
              }
              className={`absolute right-0 z-10 flex w-36 flex-col gap-1 overflow-y-auto overscroll-contain rounded-lg border border-black/10 bg-white p-1 text-xs font-medium text-black shadow-lg ${
                menuPlacement === "above" ? "bottom-full mb-1" : "top-full mt-1"
              }`}
            >
              {isOwner && (
                <button
                  type="button"
                  role="menuitem"
                  disabled={pendingAction !== null}
                  onClick={() =>
                    void handleMenuAction(isPinned ? "unpin" : "pin")
                  }
                  className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-black/10 disabled:opacity-50"
                >
                  <Pin size={12} /> {isPinned ? "Unpin" : "Pin"}
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => void handleCopyProjectLink()}
                className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-black/10"
              >
                <Copy size={12} /> Copy link
              </button>
              {isOwner && (
                <button
                  type="button"
                  role="menuitem"
                  disabled={pendingAction !== null}
                  onClick={() => {
                    setError(null);
                    setMenuOpen(false);
                    setShareOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-black/10 disabled:opacity-50"
                >
                  <Share2 size={12} /> Share
                </button>
              )}
              {isOwner && (
                <button
                  type="button"
                  role="menuitem"
                  disabled={pendingAction !== null}
                  onClick={() => void handleMenuAction("duplicate")}
                  className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-black/10 disabled:opacity-50"
                >
                  <CopyPlus size={12} /> Duplicate
                </button>
              )}
              {isOwner && (
                <button
                  type="button"
                  role="menuitem"
                  disabled={pendingAction !== null}
                  onClick={() => {
                    setDraftTitle(currentTitle);
                    setError(null);
                    setMenuOpen(false);
                    setRenameOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-black/10 disabled:opacity-50"
                >
                  <SquarePen size={12} /> Rename
                </button>
              )}

              {isOwner && (
                <div className="mt-2 flex flex-col gap-1 border-t border-black/10 pt-1">
                  <button
                    type="button"
                    role="menuitem"
                    disabled={pendingAction !== null}
                    onClick={() =>
                      void handleMenuAction(
                        isArchived ? "unarchive" : "archive",
                      )
                    }
                    className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-black/10 disabled:opacity-50"
                  >
                    <Archive size={12} /> {isArchived ? "Unarchive" : "Archive"}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={pendingAction !== null}
                    onClick={() => void handleMenuAction("delete")}
                    className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-red-600 hover:bg-red-200 disabled:opacity-50"
                  >
                    <Shredder size={12} /> Delete
                  </button>
                </div>
              )}
              {error && (
                <p
                  role="alert"
                  className="px-2 py-1 text-[10px] leading-4 text-red-600"
                >
                  {error}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      {shareOpen && (
        <ShareProjectModal
          projectId={id}
          projectTitle={currentTitle}
          onClose={() => setShareOpen(false)}
        />
      )}
      {renameOpen && (
        <AnimatedModal
          closeDisabled={pendingAction === "rename"}
          onClose={() => setRenameOpen(false)}
        >
          {(requestClose, isClosing) => (
            <form
              role="dialog"
              aria-modal="true"
              aria-labelledby={`rename-project-title-${id}`}
              onSubmit={(event) => void handleRename(event, requestClose)}
              className="modal-dialog w-full max-w-72 rounded-2xl border border-black/10 bg-white p-2 text-xs font-medium text-black shadow-xl"
            >
              <p
                role="alert"
                className=" my-2 text-xs leading-tight  font-semibold tect-center"
              >
                Rename {currentTitle}
              </p>
              <p
                role="alert"
                className=" my-2 text-xs leading-tight mute font-semibold tect-center"
              >
                This will be the name of your project and will be visible to
                anyone you share it with.
              </p>

              <input
                ref={renameInputRef}
                id={`rename-project-input-${id}`}
                type="text"
                value={draftTitle}
                maxLength={MAX_PROJECT_NAME_LENGTH}
                required
                disabled={pendingAction === "rename" || isClosing}
                onChange={(event) => setDraftTitle(event.target.value)}
                className="mt-1 h-7 w-full rounded-md font-semibold bg-black/10 px-2 text-xs outline-none focus:border-black/60 focus:ring-2 focus:ring-black/15 disabled:opacity-50"
              />

              {error && (
                <p
                  role="alert"
                  className="px-2 pt-2 text-[10px] leading-4 text-red-600"
                >
                  {error}
                </p>
              )}
              <div className="mt-2 flex w-full justify-between gap-1 pt-2">
                <button
                  type="button"
                  disabled={pendingAction === "rename" || isClosing}
                  onClick={requestClose}
                  className="h-7 rounded font-semibold px-2 w-full text-xs text-black/60 bg-black/10 hover:bg-black/20 hover:text-black disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    pendingAction === "rename" ||
                    isClosing ||
                    !draftTitle.trim() ||
                    draftTitle.trim() === currentTitle
                  }
                  className="h-7 rounded font-semibold w-full bg-black px-3 text-xs  text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {pendingAction === "rename" ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          )}
        </AnimatedModal>
      )}
    </article>
  );
};

export default ProjectCard;
