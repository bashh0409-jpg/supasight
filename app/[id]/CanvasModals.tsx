"use client";

import type { FormEvent as ReactFormEvent } from "react";

import AnimatedModal from "../components/AnimatedModal";
import { type CanvasImage } from "./canvas-model";
import { formatCanvasImageDate } from "./canvas-media";

type CanvasModalsProps = {
  isLinkImportOpen: boolean;
  linkImportUrl: string;
  linkImportError: string | null;
  isUploadingImages: boolean;
  isImportingLink: boolean;
  isSavingImageName: boolean;
  isEditingImageName: boolean;
  imageNameDraft: string;
  imageNameError: string | null;
  imageDetails: CanvasImage | null;
  onCloseLinkImport: () => void;
  onLinkImportUrlChange: (value: string) => void;
  onLinkSubmit: (event: ReactFormEvent<HTMLFormElement>) => void;
  onQueueLinkImport: () => void;
  onCloseImageDetails: () => void;
  onSubmitImageName: (event: ReactFormEvent<HTMLFormElement>, image: CanvasImage) => void;
  onImageNameDraftChange: (value: string) => void;
  onCancelImageNameEdit: () => void;
  onBeginImageNameEdit: () => void;
};

export default function CanvasModals({
  isLinkImportOpen,
  linkImportUrl,
  linkImportError,
  isUploadingImages,
  isImportingLink,
  isSavingImageName,
  isEditingImageName,
  imageNameDraft,
  imageNameError,
  imageDetails,
  onCloseLinkImport,
  onLinkImportUrlChange,
  onLinkSubmit,
  onQueueLinkImport,
  onCloseImageDetails,
  onSubmitImageName,
  onImageNameDraftChange,
  onCancelImageNameEdit,
  onBeginImageNameEdit,
}: CanvasModalsProps) {
  return (
    <>
      {isLinkImportOpen && (
        <AnimatedModal
          onClose={() => {
            onCloseLinkImport();
          }}
        >
          {(requestClose, isClosing) => (
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="canvas-link-import-title"
              className="modal-dialog w-full max-w-80 rounded-2xl border border-black/10 bg-white p-3 text-xs font-medium text-black shadow-xl"
            >
              <form onSubmit={onLinkSubmit}>
                <h2
                  id="canvas-link-import-title"
                  className="mb-2 px-2 text-xs font-semibold leading-tight"
                >
                  Add a link card or media
                </h2>

                <input
                  autoFocus
                  id="canvas-link-import-url"
                  type="url"
                  inputMode="url"
                  placeholder="https://www.behance.net/gallery/..."
                  value={linkImportUrl}
                  required
                  disabled={isClosing}
                  onChange={(event) => onLinkImportUrlChange(event.target.value)}
                  className="mt-1 h-8 w-full rounded-md bg-black/10 px-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-black/15 disabled:opacity-50"
                />
                <p className=" pt-2 font-semibold text-[10px]  text-black/50">
                  Paste Pinterest, Instagram, Behance, X, and other supported
                  pages to import the largest media. For Dribbble, Unsplash,
                  ArtStation, and Are.na, drag the picture itself onto the
                  canvas.
                </p>
                {linkImportError && (
                  <p
                    role="alert"
                    className="px-2 pt-2 text-[10px] text-red-600"
                  >
                    {linkImportError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={isClosing || !linkImportUrl.trim()}
                  onClick={() => void onQueueLinkImport()}
                  className="mt-3 h-8 w-full rounded border border-black/10 bg-white px-2 text-xs font-semibold text-black hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Add to import queue
                </button>
                <div className="mt-2 flex w-full justify-between gap-1 pt-1">
                  <button
                    type="button"
                    disabled={isClosing}
                    onClick={requestClose}
                    className="h-7 w-full rounded bg-black/10 px-2 text-xs font-semibold text-black/60 hover:bg-black/20 hover:text-black disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      isUploadingImages ||
                      isImportingLink ||
                      isClosing ||
                      !linkImportUrl.trim()
                    }
                    className="h-7 w-full rounded bg-black px-2 text-xs font-semibold text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Add link card
                  </button>
                </div>
              </form>
            </section>
          )}
        </AnimatedModal>
      )}
      {imageDetails && (
        <AnimatedModal
          closeDisabled={isSavingImageName}
          onClose={() => {
            onCloseImageDetails();
          }}
        >
          {(requestClose, isClosing) => (
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby={
                isEditingImageName
                  ? `canvas-image-rename-title-${imageDetails.id}`
                  : `canvas-image-details-title-${imageDetails.id}`
              }
              className="modal-dialog max-h-[85vh] w-full max-w-72 overflow-y-auto rounded-2xl border border-black/10 bg-white p-2 text-xs font-medium text-black shadow-xl"
            >
              {isEditingImageName ? (
                <form
                  onSubmit={(event) =>
                    void onSubmitImageName(event, imageDetails)
                  }
                >
                  <h2
                    id={`canvas-image-rename-title-${imageDetails.id}`}
                    className="my-2 px-2 text-xs font-semibold leading-tight"
                  >
                    Update image name
                  </h2>
                  <label
                    htmlFor={`canvas-image-name-input-${imageDetails.id}`}
                    className="px-2 text-xs font-semibold"
                  >
                    Image name
                  </label>
                  <input
                    autoFocus
                    id={`canvas-image-name-input-${imageDetails.id}`}
                    type="text"
                    value={imageNameDraft}
                    maxLength={255}
                    required
                    disabled={isSavingImageName || isClosing}
                    onChange={(event) => onImageNameDraftChange(event.target.value)}
                    className="mt-1 h-8 w-full rounded-md bg-black/10 px-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-black/15 disabled:opacity-50"
                  />
                  {imageNameError && (
                    <p
                      role="alert"
                      className="px-2 pt-2 font-semibold text-[10px] text-red-600"
                    >
                      {imageNameError}
                    </p>
                  )}
                  <div className="mt-2 flex w-full justify-between gap-1 pt-2">
                    <button
                      type="button"
                      disabled={isSavingImageName || isClosing}
                      onClick={() => {
                        onCancelImageNameEdit();
                      }}
                      className="h-7 w-full rounded bg-black/10 px-2 text-xs font-semibold text-black/60 hover:bg-black/20 hover:text-black disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={
                        isSavingImageName ||
                        isClosing ||
                        !imageNameDraft.trim() ||
                        imageNameDraft.trim() === imageDetails.fileName
                      }
                      className="h-7 w-full rounded bg-black px-2 text-xs font-semibold text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isSavingImageName ? "Saving..." : "Save"}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <h2
                    id={`canvas-image-details-title-${imageDetails.id}`}
                    className="my-2 px-2 text-xs font-semibold leading-tight"
                  >
                    File details
                  </h2>
                  <dl className="grid gap-1 px-2 py-1 font-semibold">
                    <div className="flex flex-col items-start gap-">
                      <dt className="shrink-0 text-black">File name</dt>
                      <dd className="break-all">
                        <button
                          type="button"
                          onClick={() => {
                            onBeginImageNameEdit();
                          }}
                          className="cursor-pointer text-left mute font-semibold underline decoration-dotted underline-offset-2 hover:text-black/60"
                        >
                          {imageDetails.fileName}
                        </button>
                      </dd>
                    </div>
                    <div className="flex flex-col items-start gap-1">
                      <dt className="shrink-0 text-black">Source</dt>
                      <dd className="break-all font-semibold">
                        {imageDetails.sourceUrl ? (
                          <a
                            href={imageDetails.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline decoration-dotted underline-offset-2 hover:text-black/60"
                          >
                            {imageDetails.sourceUrl}
                          </a>
                        ) : (
                          <span className="mute">Local upload</span>
                        )}
                      </dd>
                    </div>
                    {[
                      [
                        "Date created",
                        formatCanvasImageDate(imageDetails.createdAt),
                      ],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="flex flex-col items-start gap-1"
                      >
                        <dt className="shrink-0 text-black">{label}</dt>
                        <dd className="break-all mute font-semibold">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-2 flex w-full justify-end pt-2">
                    <button
                      type="button"
                      onClick={requestClose}
                      disabled={isClosing}
                      className="h-7 w-full rounded bg-black/10 px-2 text-xs font-semibold text-black/60 hover:bg-black/20 hover:text-black disabled:opacity-50"
                    >
                      Close
                    </button>
                  </div>
                </>
              )}
            </section>
          )}
        </AnimatedModal>
      )}
    </>
  );
}
