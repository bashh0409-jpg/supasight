"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useProjectTransition } from "../components/ProjectTransition";
import { createProject, type CreateProjectState } from "./actions";
import { createProjectUrl } from "./project-url";

const initialState: CreateProjectState = { error: null };

export default function CreateProjectButton({
  iconOnly = false,
}: {
  iconOnly?: boolean;
}) {
  const router = useRouter();
  const { showProjectTransition } = useProjectTransition();
  const handledProjectIdRef = useRef<string | null>(null);
  const [state, formAction, isPending] = useActionState(
    createProject,
    initialState,
  );

  useEffect(() => {
    if (!state.projectId || handledProjectIdRef.current === state.projectId) {
      return;
    }

    handledProjectIdRef.current = state.projectId;
    const projectHref = createProjectUrl(
      state.projectTitle ?? "Project",
      state.projectId,
    );
    showProjectTransition(state.projectTitle ?? "Project created", {
      onCovered: () => router.push(projectHref),
      waitForCanvas: true,
    });
  }, [router, showProjectTransition, state.projectId, state.projectTitle]);

  return (
    <form
      action={formAction}
      className="relative flex flex-col items-center gap-2"
    >
      <button
        type="submit"
        disabled={isPending}
        aria-busy={isPending}
        aria-label={iconOnly ? "Create new project" : undefined}
        title={iconOnly ? "Create new project" : undefined}
        className={
          iconOnly
            ? "flex h-6 w-6 items-center justify-center rounded bg-black text-white transition hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40 disabled:cursor-wait disabled:opacity-60"
            : "inline-flex h-6 items-center justify-center gap-2 rounded-sm bg-black/5 px-3 text-xs font-semibold text-black transition hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20 disabled:cursor-wait disabled:opacity-60"
        }
      >
        {iconOnly ? (
          <Plus size={16} aria-hidden="true" />
        ) : isPending ? (
          "Creating..."
        ) : (
          "New project"
        )}
      </button>{" "}
      {state.error && (
        <p
          role="alert"
          className="absolute left-0 top-full z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-sm border border-red-200 bg-red-200 px-2 p-1 text-left text-xs leading-4 text-red-700 font-semibold shadow-lg"
        >
          {state.error}ed3ed3edfe3
        </p>
      )}
    </form>
  );
}
