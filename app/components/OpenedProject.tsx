"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { getProjectTitle, renameProject } from "@/app/projects/actions";
import { MAX_PROJECT_NAME_LENGTH } from "@/app/projects/constants";
import AnimatedModal from "./AnimatedModal";
import { useNotifications } from "./NotificationProvider";

export default function OpenedProject({
  projectId,
  rulersVisible,
}: {
  projectId: string | null;
  rulersVisible: boolean;
}) {
  const { notify } = useNotifications();
  const [project, setProject] = useState<{
    id: string;
    title: string;
    canEdit: boolean;
  } | null>(null);
  const [failure, setFailure] = useState<{
    projectId: string;
    message: string;
  } | null>(null);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const hasProject = projectId !== null && project?.id === projectId;
  const error = failure?.projectId === projectId ? failure.message : null;
  const isLoadingProject = Boolean(projectId && !hasProject && !error);
  const title = !projectId
      ? "Opened project"
      : hasProject
        ? project.title
        : error
          ? "Unavailable"
          : "";
  const isEditing = projectId !== null && editingProjectId === projectId;

  useEffect(() => {
    if (!projectId) {
      document.title = "Supasight — Visual workspace";
    } else if (project?.id === projectId) {
      document.title = project.title;
    } else if (failure?.projectId === projectId) {
      document.title = "Project unavailable | Supasight";
    } else {
      document.title = "Loading project | Supasight";
    }
  }, [failure?.projectId, project?.id, project?.title, projectId]);

  useEffect(() => {
    if (!projectId) return;

    let active = true;
      startTransition(() => {
        void getProjectTitle(projectId)
          .then((result) => {
            if (!active) return;
            if (result.error || !result.title) {
              setFailure({
                projectId,
                message: result.error ?? "Could not load this project.",
              });
              return;
            }

            setProject({
              id: projectId,
              title: result.title,
              canEdit: result.canEdit === true,
            });
          })
          .catch((error: unknown) => {
            console.error("Could not load project name:", error);
            if (active) {
              setFailure({
                projectId,
                message: "Could not load this project.",
              });
            }
          });
      });

    return () => {
      active = false;
    };
  }, [projectId, startTransition]);

  useEffect(() => {
    if (isEditing) inputRef.current?.focus();
  }, [isEditing]);

  function handleSubmit(
    event: FormEvent<HTMLFormElement>,
    requestClose: () => void,
  ) {
    event.preventDefault();
    if (!projectId) return;

    startTransition(() => {
      void renameProject(projectId, draft)
        .then((result) => {
          if (result.error || !result.title) {
            setFailure({
              projectId,
              message: result.error ?? "Could not rename this project.",
            });
            return;
          }

          setProject({ id: projectId, title: result.title, canEdit: true });
          notify("Project renamed", `The project is now called “${result.title}”.`);
          requestClose();
          setFailure(null);
        })
        .catch((error: unknown) => {
          console.error("Could not rename project:", error);
          setFailure({
            projectId,
            message: "Could not rename this project.",
          });
        });
    });
  }

  return (
    <>
      <div
        className={`absolute left-1/2 ${
          rulersVisible ? "top-4" : "top-2"
        } z-50 w-fit -translate-x-1/2 transition-[top] duration-300 ease-out`}
      >
        <button
          type="button"
          aria-label={
            hasProject && project?.canEdit
              ? `Edit project name: ${title}`
              : title
          }
          title={
            hasProject && project?.canEdit
              ? "Click to rename project"
              : undefined
          }
          disabled={!hasProject || !project?.canEdit}
          onClick={() => {
            if (!project?.canEdit) return;
            setDraft(project.title);
            setFailure(null);
            setEditingProjectId(project.id);
          }}
          className="flex max-w-64 items-center gap-2 rounded p-1 px-2 text-xs font-semibold hover:bg-black/15 hover:mute focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40 disabled:cursor-default"
        >
          {isLoadingProject ? (
            <span
              aria-hidden="true"
              className="h-3 w-24 animate-pulse rounded bg-black/10"
            />
          ) : (
            <>
              <span className="truncate">{title}</span>
              {hasProject}
            </>
          )}
        </button>
        {error && !isEditing && (
        <p
          role="alert"
          className="absolute left-1/2 top-full w-max max-w-72 -translate-x-1/2 rounded bg-red-700 px-2 py-1 text-center text-xs font-semibold text-white shadow-lg"
        >
          {error}
        </p>
        )}
      </div>

      {isEditing && (
        <AnimatedModal
          closeDisabled={isPending}
          onClose={() => setEditingProjectId(null)}
        >
          {(requestClose, isClosing) => (
            <form
              role="dialog"
              aria-modal="true"
              aria-labelledby={`rename-opened-project-title-${projectId}`}
              onSubmit={(event) => handleSubmit(event, requestClose)}
              className="modal-dialog w-full max-w-72 rounded-2xl border border-black/10 bg-white p-2 text-xs font-medium text-black shadow-xl"
            >
            <h2
              id={`rename-opened-project-title-${projectId}`}
              className="my-2 text-xs font-semibold leading-tight"
            >
              Rename {title}
            </h2>
            <p className="my-2  text-xs font-semibold leading-tight text-black/50">
              This will be the name of your project and will be visible to
              anyone you share it with.
            </p>
            <input
              ref={inputRef}
              id={`rename-opened-project-input-${projectId}`}
              type="text"
              aria-label="Project name"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={MAX_PROJECT_NAME_LENGTH}
              required
              disabled={isPending || isClosing}
              className="mt-1 h-7 w-full rounded-md bg-black/10 px-2 text-xs font-semibold outline-none focus:border-black/60 focus:ring-2 focus:ring-black/15 disabled:opacity-50"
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
                disabled={isPending || isClosing}
                onClick={requestClose}
                className="h-7 w-full rounded bg-black/10 px-2 text-xs font-semibold text-black/60 hover:bg-black/20 hover:text-black disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  isPending || isClosing || !draft.trim() || draft.trim() === title
                }
                className="h-7 w-full rounded bg-black px-3 text-xs font-semibold text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPending ? "Saving..." : "Save"}
              </button>
            </div>
            </form>
          )}
        </AnimatedModal>
      )}
    </>
  );
}
