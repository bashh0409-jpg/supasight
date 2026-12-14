"use client";

import { useEffect, useState, useTransition } from "react";
import { updateProjectLastViewed } from "./actions";

export default function ProjectLastViewed({
  projectId,
}: {
  projectId: string | null;
}) {
  const [failure, setFailure] = useState<{
    projectId: string;
    message: string;
  } | null>(null);
  const [, startTransition] = useTransition();
  const error = failure?.projectId === projectId ? failure.message : null;

  useEffect(() => {
    if (!projectId) return;

    let active = true;
    startTransition(() => {
      void updateProjectLastViewed(projectId)
        .then((result) => {
          if (active && result.error) {
            setFailure({ projectId, message: result.error });
          }
        })
        .catch((error: unknown) => {
          console.error("Could not update project last viewed time:", error);
          if (active) {
            setFailure({
              projectId,
              message: "Could not update this project's last viewed time.",
            });
          }
        });
    });

    return () => {
      active = false;
    };
  }, [projectId, startTransition]);

  if (!error) return null;

  return (
    <p
      role="alert"
      className="fixed hidden right-4 top-4 z-[100] max-w-sm rounded-lg bg-red-700 px-3 py-2 text-xs font-medium text-white shadow-lg"
    >
      {error}
    </p>
  );
}
