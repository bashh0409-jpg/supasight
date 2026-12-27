"use client";

import type {
  ChangeEvent as ReactChangeEvent,
  Dispatch,
  RefObject,
  SetStateAction,
} from "react";

import { CANVAS_IMAGE_EXTENSIONS } from "../../lib/canvas-media";
import { type CanvasShapeKind, shapes, tools } from "./canvas-model";
import { isProjectId } from "./canvas-media";
import { buttonClass, buttonClass2, commands, panelClass } from "./canvas-ui";

type CanvasToolbarProps = {
  toolbarRef: RefObject<HTMLDivElement | null>;
  imageInputRef: RefObject<HTMLInputElement | null>;
  canvasRef: RefObject<HTMLDivElement | null>;
  canvasRulersVisible: boolean;
  shapePickerOpen: boolean;
  commandMenuOpen: boolean;
  activeTool: string;
  selectedShape: CanvasShapeKind;
  projectId: string | null;
  selectedCanvasItem: string | null;
  selectedCanvasItemOrderIndex: number;
  canvasItemOrderLength: number;
  canvasShapeCount: number;
  canvasImageCount: number;
  isApplyingCanvasHistory: boolean;
  isUploadingImages: boolean;
  isImportingLink: boolean;
  isSavingImageName: boolean;
  isSavingCanvasImagePosition: boolean;
  pendingCanvasImageDeletes: number;
  onImageInputChange: (event: ReactChangeEvent<HTMLInputElement>) => void;
  setActiveTool: Dispatch<SetStateAction<string>>;
  setShapePickerOpen: Dispatch<SetStateAction<boolean>>;
  setCommandMenuOpen: Dispatch<SetStateAction<boolean>>;
  setSelectedShape: Dispatch<SetStateAction<CanvasShapeKind>>;
  setLinkImportUrl: Dispatch<SetStateAction<string>>;
  setLinkImportError: Dispatch<SetStateAction<string | null>>;
  setIsLinkImportOpen: Dispatch<SetStateAction<boolean>>;
  onDeleteSelected: () => void;
  onAutoArrange: () => void;
  onMoveSelected: (direction: -1 | 1) => void;
};

export default function CanvasToolbar({
  toolbarRef,
  imageInputRef,
  canvasRef,
  canvasRulersVisible,
  shapePickerOpen,
  commandMenuOpen,
  activeTool,
  selectedShape,
  projectId,
  selectedCanvasItem,
  selectedCanvasItemOrderIndex,
  canvasItemOrderLength,
  canvasShapeCount,
  canvasImageCount,
  isApplyingCanvasHistory,
  isUploadingImages,
  isImportingLink,
  isSavingImageName,
  isSavingCanvasImagePosition,
  pendingCanvasImageDeletes,
  onImageInputChange,
  setActiveTool,
  setShapePickerOpen,
  setCommandMenuOpen,
  setSelectedShape,
  setLinkImportUrl,
  setLinkImportError,
  setIsLinkImportOpen,
  onDeleteSelected,
  onAutoArrange,
  onMoveSelected,
}: CanvasToolbarProps) {
  return (
    <div
      ref={toolbarRef}
      className={`${panelClass} ${
        canvasRulersVisible ? "bottom-4" : "bottom-2"
      } left-1/2 -translate-x-1/2 flex-col-reverse justify-start transition-[height,bottom] duration-300 ease-out ${
        shapePickerOpen ? "h-20" : commandMenuOpen ? "" : "h-10"
      }`}
      style={
        commandMenuOpen
          ? { height: `min(${commands.length * 40 + 40}px, 35dvh)` }
          : undefined
      }
    >
      <input
        ref={imageInputRef}
        type="file"
        accept={Object.keys(CANVAS_IMAGE_EXTENSIONS).join(",")}
        multiple
        aria-label="Choose image files"
        className="hidden"
        onChange={onImageInputChange}
      />
      <div className="flex items-center justify-center gap-1">
        {tools.map(({ label, icon }) =>
          label === "Shape" ? (
            <button
              key={label}
              aria-label="Shape"
              aria-haspopup="menu"
              aria-expanded={shapePickerOpen}
              className={`${buttonClass} ${activeTool === "Shape" ? "bg-white/20" : ""}`}
              onClick={() => {
                setActiveTool("Shape");
                setShapePickerOpen((open) => !open);
                setCommandMenuOpen(false);
              }}
            >
              {icon}
            </button>
          ) : label === "Link" ? (
            <button
              key={label}
              type="button"
              aria-label="Add a link card or image"
              title={
                !isProjectId(projectId)
                  ? "Open a project to add links or images"
                  : "Add a link card or import an image"
              }
              disabled={!isProjectId(projectId)}
              className={`${buttonClass} disabled:cursor-not-allowed disabled:opacity-40`}
              onClick={() => {
                setActiveTool("Select");
                setShapePickerOpen(false);
                setCommandMenuOpen(false);
                setLinkImportUrl("");
                setLinkImportError(null);
                setIsLinkImportOpen(true);
              }}
            >
              {icon}
            </button>
          ) : label === "Image" ? (
            <button
              key={label}
              type="button"
              aria-label="Add images"
              title={
                !isProjectId(projectId)
                  ? "Open a project to upload images"
                  : "Add images to the import queue"
              }
              disabled={!isProjectId(projectId)}
              className={`${buttonClass} disabled:cursor-not-allowed disabled:opacity-40`}
              onClick={() => {
                setActiveTool("Select");
                setShapePickerOpen(false);
                setCommandMenuOpen(false);
                imageInputRef.current?.click();
              }}
            >
              {icon}
            </button>
          ) : label === "Command" ? (
            <button
              key={label}
              aria-label="Command"
              aria-haspopup="menu"
              aria-expanded={commandMenuOpen}
              className={`${buttonClass} ${commandMenuOpen ? "bg-white/20" : ""}`}
              onClick={() => {
                setCommandMenuOpen((open) => !open);
                setShapePickerOpen(false);
              }}
            >
              {icon}
            </button>
          ) : (
            <button
              key={label}
              aria-label={label}
              className={`${buttonClass} ${activeTool === label ? "bg-white/20" : ""}`}
              onClick={() => {
                setActiveTool(label);
                setShapePickerOpen(false);
                setCommandMenuOpen(false);
              }}
            >
              {icon}
            </button>
          ),
        )}
      </div>
      {(shapePickerOpen || commandMenuOpen) && (
        <div
          role="menu"
          aria-label={shapePickerOpen ? "Choose a shape" : "Commands"}
          className={
            commandMenuOpen
              ? "grid w-full min-h-0 max-h-[calc(30dvh)] grid-cols-1 gap-1 overflow-y-auto overscroll-contain touch-pan-y"
              : "flex items-center justify-center gap-1"
          }
        >
          {shapePickerOpen
            ? shapes.map((shape) => (
                <button
                  key={shape.label}
                  role="menuitemradio"
                  aria-label={shape.label}
                  aria-checked={selectedShape === shape.label}
                  className={`${buttonClass2} ${
                    selectedShape === shape.label ? "bg-white/20" : ""
                  }`}
                  onClick={() => {
                    setSelectedShape(shape.label);
                    setActiveTool("Shape");
                    setShapePickerOpen(false);
                  }}
                >
                  {shape.icon}{" "}
                  {shape.shortcut && (
                    <span className="text-white/50 w-5 uppercase">
                      {" "}
                      {shape.shortcut}
                    </span>
                  )}
                </button>
              ))
            : commands.map(({ label, shortcut }) => {
                const disabled =
                  (label === "Delete" && !selectedCanvasItem) ||
                  (label === "Auto arrange" &&
                    (canvasShapeCount + canvasImageCount < 2 ||
                      isApplyingCanvasHistory ||
                      isUploadingImages ||
                      isImportingLink ||
                      isSavingImageName ||
                      isSavingCanvasImagePosition ||
                      pendingCanvasImageDeletes > 0)) ||
                  (label === "forward" &&
                    (selectedCanvasItemOrderIndex < 0 ||
                      selectedCanvasItemOrderIndex >=
                        canvasItemOrderLength - 1)) ||
                  (label === "backward" &&
                    selectedCanvasItemOrderIndex <= 0);

                return (
                  <button
                    key={label}
                    type="button"
                    role="menuitem"
                    disabled={disabled}
                    className="flex h-8 w-full items-center justify-between gap-3 whitespace-nowrap rounded-lg px-3 text-[11px] font-semibold capitalize hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                    onClick={() => {
                      if (label === "Delete") {
                        setCommandMenuOpen(false);
                        onDeleteSelected();
                        return;
                      }
                      if (label === "Auto arrange") {
                        onAutoArrange();
                        return;
                      }
                      if (label === "forward" || label === "backward") {
                        setCommandMenuOpen(false);
                        canvasRef.current?.focus({ preventScroll: true });
                        onMoveSelected(label === "forward" ? 1 : -1);
                      }
                    }}
                  >
                    <span className="font-mono uppercase">{label}</span>
                    {shortcut && (
                      <span className="text-white/50 ">{shortcut}</span>
                    )}
                  </button>
                );
              })}
        </div>
      )}
    </div>
  );
}
