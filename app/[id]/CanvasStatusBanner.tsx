"use client";

import type { RefObject } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

type CanvasStatusBannerProps = {
  canvasError: string | null;
  isUploadingImages: boolean;
  isImportingLink: boolean;
  isCheckingCanvasDuplicates: boolean;
  canvasDuplicateWarning: string | null;
  showCanvasTabWarning: boolean;
  dismissRef: RefObject<HTMLButtonElement | null>;
  onDismiss: () => void;
};

export default function CanvasStatusBanner({
  canvasError,
  isUploadingImages,
  isImportingLink,
  isCheckingCanvasDuplicates,
  canvasDuplicateWarning,
  showCanvasTabWarning,
  dismissRef,
  onDismiss,
}: CanvasStatusBannerProps) {
  if (
    !(
      canvasError ||
      isUploadingImages ||
      isImportingLink ||
      isCheckingCanvasDuplicates ||
      canvasDuplicateWarning ||
      showCanvasTabWarning
    ) ||
    typeof document === "undefined"
  ) {
    return null;
  }

  return createPortal(
    <div
      className={`absolute left-1/2 top-14 z-40 flex max-w-[30vw] -translate-x-1/2 items-center gap-2 rounded-xl border px-2 py-2 text-xs font-semibold shadow-lg ${
        showCanvasTabWarning || canvasDuplicateWarning
          ? "border-amber-300 bg-amber-50 text-amber-950"
          : "border-black/10 bg-white text-black"
      }`}
    >
      {canvasError ? (
        <p role="alert" className="break-words font-semibold">
          {canvasError}
        </p>
      ) : isUploadingImages ||
        isImportingLink ||
        isCheckingCanvasDuplicates ? (
        <div role="status" className="flex items-center gap-1">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            height="16px"
            width="16px"
            fill="#999"
            className="animate-spin"
          >
            <path d="M8.13,21.21Q6.3,20.43 4.94,19.06Q3.58,17.7 2.79,15.88T2,11.99T2.79,8.11T4.94,4.94T8.13,2.79T12,2q0.43,0 0.71,0.29T13,3q0,0.42-0.29,0.71T12,4Q8.68,4 6.34,6.34T4,12t2.34,5.66T12,20t5.66-2.34T20,12q0-0.43 0.29-0.71T21,11q0.43 0 0.71,0.29T22,12q0,2.05-0.79,3.88t-2.15,3.19t-3.17,2.15T12.01,22T8.13,21.21Z" />
          </svg>
          <span>
            {isCheckingCanvasDuplicates
              ? "Checking for duplicates..."
              : isImportingLink
                ? "Importing media..."
                : "Uploading images..."}
          </span>
        </div>
      ) : null}
      {showCanvasTabWarning && (
        <p role="status" className="break-words">
          Open elsewhere. Edits may conflict.
        </p>
      )}
      {canvasDuplicateWarning && (
        <p role="status" className="break-words">
          {canvasDuplicateWarning}
        </p>
      )}
      {(canvasError ||
        showCanvasTabWarning ||
        canvasDuplicateWarning) && (
        <button
          ref={dismissRef}
          type="button"
          aria-label="Dismiss canvas message"
          className="w-4 bg-[#D9D9D9] h-4 flex items-center justify-center rounded-sm mute"
          onClick={onDismiss}
        >
          <X size={14} />
        </button>
      )}
    </div>,
    document.body,
  );
}
