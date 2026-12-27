"use client";

import type { CanvasImportJob } from "./canvas-media";

type CanvasImportQueueProps = {
  activeCanvasImport: CanvasImportJob | null;
  canvasImportJobs: CanvasImportJob[];
  importQueueCount: number;
  isImportQueueOpen: boolean;
  onToggleOpen: () => void;
  onRetry: (jobId: number) => void;
  onRemove: (jobId: number) => void;
};

export default function CanvasImportQueue({
  activeCanvasImport,
  canvasImportJobs,
  importQueueCount,
  isImportQueueOpen,
  onToggleOpen,
  onRetry,
  onRemove,
}: CanvasImportQueueProps) {
  if (!activeCanvasImport && canvasImportJobs.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Canvas import queue"
      className="absolute right-2 top-14 opacity-0 z-40 w-fit rounded-xl border border-black/10 bg-white text-xs text-black shadow-xl"
    >
      <button
        type="button"
        aria-expanded={isImportQueueOpen}
        onClick={onToggleOpen}
        className="flex h-9 w-full items-center justify-between gap-2 rounded-xl px-3 text-left font-semibold hover:bg-black/5"
      >
        <span className="rounded-full bg-black/10 px-2 py-0.5">
          {importQueueCount}
          {canvasImportJobs.some((job) => job.status === "failed") &&
            ` · ${canvasImportJobs.filter((job) => job.status === "failed").length} failed`}
        </span>
      </button>
      {isImportQueueOpen && (
        <ul
          id="canvas-import-queue-list"
          className="max-h-64 space-y-1 hidden overflow-y-auto border-t border-black/10 p-2"
        >
          {activeCanvasImport && (
            <li
              role="status"
              className="flex items-center justify-between gap-2 rounded-lg bg-black/5 px-2 py-2"
            >
              <span className="min-w-0 truncate">
                Importing {activeCanvasImport.label}
              </span>
              <span className="shrink-0 text-black/50">Active</span>
            </li>
          )}
          {canvasImportJobs.map((job) => (
            <li
              key={job.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-black/5 px-2 py-2"
            >
              <span className="min-w-0">
                <span className="block truncate">{job.label}</span>
                <span
                  className={
                    job.status === "failed"
                      ? "text-red-600"
                      : "text-black/50"
                  }
                >
                  {job.status === "failed" ? job.error : "Queued"}
                </span>
              </span>
              <span className="flex shrink-0 gap-1">
                {job.status === "failed" && (
                  <button
                    type="button"
                    aria-label={`Retry ${job.label}`}
                    onClick={() => onRetry(job.id)}
                    className="rounded px-1.5 py-1 font-semibold hover:bg-black/10"
                  >
                    Retry
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Remove ${job.label} from import queue`}
                  onClick={() => onRemove(job.id)}
                  className="rounded px-1.5 py-1 font-semibold hover:bg-black/10"
                >
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
