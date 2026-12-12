"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useProjectTransition } from "../components/ProjectTransition";
import { createProject, type CreateProjectState } from "./actions";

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
    if (
      !state.projectId ||
      handledProjectIdRef.current === state.projectId
    ) {
      return;
    }

    handledProjectIdRef.current = state.projectId;
    const projectHref = `/c?projectId=${encodeURIComponent(state.projectId)}`;
    showProjectTransition("Project created", {
      onCovered: () => router.push(projectHref),
    });
  }, [router, showProjectTransition, state.projectId]);

  return (
    <form action={formAction} className="flex flex-col items-center gap-2">
      <button
        type="submit"
        disabled={isPending}
        aria-busy={isPending}
        aria-label={iconOnly ? "Create new project" : undefined}
        title={iconOnly ? "Create new project" : undefined}
        className={
          iconOnly
            ? "flex h-6 w-6 items-center justify-center rounded bg-black text-white transition hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40 disabled:cursor-wait disabled:opacity-60"
            : "inline-flex h-7 items-center justify-center gap-2 rounded-sm bg-black/5 px-3 text-xs font-semibold text-black transition hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20 disabled:cursor-wait disabled:opacity-60"
        }
      >
        {iconOnly ? (
          <Plus size={16} aria-hidden="true" />
        ) : isPending ? (
          "Creating..."
        ) : (
          "New project"
        )}
      </button>
      {state.error && (
        <p role="alert" className="max-w-64 text-center text-xs text-red-600">
          {state.error}
        </p>
      )}
    </form>
  );
}
