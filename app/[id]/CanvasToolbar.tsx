"use client";

import {
  useEffect,
  useState,
  type ChangeEvent as ReactChangeEvent,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";

import { CANVAS_IMAGE_EXTENSIONS } from "../../lib/canvas-media";
import { Brush, ChevronDown, PenTool } from "lucide-react";
import ColorField from "../components/sidebar/styles/controls/ColorField";
import { type CanvasDrawingMode } from "../../lib/canvas-drawing";
import { AppearanceField } from "../components/sidebar/styles/appearance/AppearanceSection";
import { type CanvasShapeKind, shapes, tools } from "./canvas-model";
import { isProjectId } from "./canvas-media";
import { buttonClass, buttonClass2, commands, flyoutMenuClass, flyoutMenuItemClass, panelClass } from "./canvas-ui";

const DRAWING_MODES: { mode: CanvasDrawingMode; Icon: typeof Brush; title: string }[] = [
  { mode: "Brush", Icon: Brush, title: "Brush: drag to draw freehand" },
  { mode: "Pen", Icon: PenTool, title: "Pen: click to place points, then click the first point to close the shape" },
];

const TOOL_GROUPS: Record<string, string[]> = {
  Select: ["Select", "Lasso"],
  Image: ["Image", "Link"],
  Text: ["Text", "Note"],
  Draw: ["Draw", "Erase"],
};
const WIDTH_MENU = "Drawing width";
const GROUPED_TOOLS = new Set(Object.values(TOOL_GROUPS).flatMap((group) => group.slice(1)));
const TOOL_LABELS: Record<string, { label: string; title: string; shortcut?: string }> = {
  Select: { label: "Select", title: "Select" },
  Lasso: { label: "Lasso", title: "Lasso (L)", shortcut: "L" },
  Image: { label: "Add images", title: "Add images to the import queue" },
  Link: { label: "Add a link card or image", title: "Add a link card or import an image" },
  Text: { label: "Add text", title: "Add text (T)", shortcut: "T" },
  Note: { label: "Note", title: "Add note (N)", shortcut: "N" },
  Draw: { label: "Draw", title: "Draw (P)", shortcut: "P" },
  Erase: { label: "Erase", title: "Erase" },
};
const toolIcon = (label: string) => tools.find((tool) => tool.label === label)?.icon;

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
  drawingMode: CanvasDrawingMode;
  onDrawingModeChange: (mode: CanvasDrawingMode) => void;
  editingDrawing: boolean;
  drawingColor: string;
  canvasColors: string[];
  drawingWidth: number;
  onDrawingColorChange: (color: string) => void;
  onDrawingWidthChange: (width: number) => void;
  hasCanvasClipboard: boolean;
  onCopy: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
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
  drawingMode,
  onDrawingModeChange,
  editingDrawing,
  drawingColor,
  canvasColors,
  drawingWidth,
  onDrawingColorChange,
  onDrawingWidthChange,
  hasCanvasClipboard,
  onCopy,
  onPaste,
  onDuplicate,
}: CanvasToolbarProps) {
  const showDrawingOptions = (activeTool === "Draw" || editingDrawing) && !shapePickerOpen && !commandMenuOpen;
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [groupChoice, setGroupChoice] = useState<Record<string, string>>({});
  const hasProject = isProjectId(projectId);
  const activeGroup = Object.keys(TOOL_GROUPS).find((group) => TOOL_GROUPS[group].includes(activeTool));
  if (activeGroup && (groupChoice[activeGroup] ?? activeGroup) !== activeTool) {
    setGroupChoice({ ...groupChoice, [activeGroup]: activeTool });
  }

  if (openGroup === WIDTH_MENU && !showDrawingOptions) setOpenGroup(null);

  useEffect(() => {
    if (!openGroup) return;
    const closeOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest("[data-tool-group]")) setOpenGroup(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setOpenGroup(null);
    };
    window.addEventListener("pointerdown", closeOutside, true);
    window.addEventListener("keydown", closeOnEscape, true);
    return () => {
      window.removeEventListener("pointerdown", closeOutside, true);
      window.removeEventListener("keydown", closeOnEscape, true);
    };
  }, [openGroup]);

  useEffect(() => {
    if (!shapePickerOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setShapePickerOpen(false);
      setActiveTool("Select");
    };
    window.addEventListener("keydown", closeOnEscape, true);
    return () => window.removeEventListener("keydown", closeOnEscape, true);
  }, [shapePickerOpen, setShapePickerOpen, setActiveTool]);

  const runTool = (label: string) => {
    setOpenGroup(null);
    setShapePickerOpen(false);
    setCommandMenuOpen(false);
    if (label === "Image") {
      setActiveTool("Select");
      imageInputRef.current?.click();
    } else if (label === "Link") {
      setActiveTool("Select");
      setLinkImportUrl("");
      setLinkImportError(null);
      setIsLinkImportOpen(true);
    } else {
      setActiveTool(label);
    }
  };
  return (
    <div
      ref={toolbarRef}
      data-flyout-anchor
      className={`${panelClass} ${
        canvasRulersVisible ? "bottom-4" : "bottom-2"
      } left-1/2 -translate-x-1/2 flex-col-reverse justify-start transition-[height,bottom] duration-300 ease-out ${
        showDrawingOptions
          ? "h-19"
          : commandMenuOpen
            ? ""
            : "h-10"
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
        {tools.map(({ label, icon }) => {
          if (GROUPED_TOOLS.has(label)) return null;
          const group = TOOL_GROUPS[label];
          if (group) {
            const isInsert = label === "Image";
            const current = isInsert
              ? label
              : group.includes(activeTool)
                ? activeTool
                : label === "Select"
                  ? label
                  : (groupChoice[label] ?? label);
            const open = openGroup === label;
            const toggle = () => {
              setOpenGroup(open ? null : label);
              setShapePickerOpen(false);
              setCommandMenuOpen(false);
            };
            const meta = TOOL_LABELS[current];
            const next = !isInsert && current === activeTool ? group[(group.indexOf(current) + 1) % group.length] : null;
            return (
              <div key={label} data-tool-group className="relative flex items-center">
                <button
                  type="button"
                  aria-label={isInsert ? "Add image or link" : meta.label}
                  title={
                    isInsert
                      ? hasProject ? "Add image or link" : "Open a project to add links or images"
                      : next ? `${meta.title}. Click to switch to ${next}` : meta.title
                  }
                  aria-haspopup={isInsert ? "menu" : undefined}
                  aria-expanded={isInsert ? open : undefined}
                  disabled={isInsert && !hasProject}
                  className={`${buttonClass} disabled:cursor-not-allowed disabled:opacity-40 ${
                    (isInsert ? open : group.includes(activeTool)) ? "bg-white/20" : ""
                  }`}
                  onClick={() => (isInsert ? toggle() : runTool(next ?? current))}
                >
                  {toolIcon(current)}
                </button>
                {!isInsert && (
                  <button
                    type="button"
                    aria-label={`More ${label.toLowerCase()} tools`}
                    aria-haspopup="menu"
                    aria-expanded={open}
                    onClick={toggle}
                    className={`flex h-4 w-4 ml-1 items-center justify-center rounded text-white/60 hover:bg-[#555] hover:text-white ${
                      open ? "bg-white/20 text-white" : ""
                    }`}
                  >
                    <ChevronDown aria-hidden="true" size={10} />
                  </button>
                )}
                {open && (
                  <div
                    role="menu"
                    aria-label={`${label} tools`}
                    className={`${flyoutMenuClass} left-0`}
                  >
                    {group.map((item) => (
                      <button
                        key={item}
                        type="button"
                        role={isInsert ? "menuitem" : "menuitemradio"}
                        aria-checked={isInsert ? undefined : current === item}
                        aria-label={TOOL_LABELS[item].label}
                        onClick={() => {
                          setGroupChoice((choice) => ({ ...choice, [label]: item }));
                          runTool(item);
                        }}
                        className={`${flyoutMenuItemClass} ${
                          !isInsert && current === item ? "bg-white/15" : ""
                        }`}
                      >
                        <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center">
                          {toolIcon(item)}
                        </span>
                        <span className="flex-1 text-left">{item}</span>
                        {TOOL_LABELS[item].shortcut && (
                          <span className="text-white/50">{TOOL_LABELS[item].shortcut}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          }
          if (label === "Shape") {
            return (
              <div key={label} className="relative">
                <button
                  type="button"
                  aria-label="Shape"
                  aria-haspopup="menu"
                  aria-expanded={shapePickerOpen}
                  className={`${buttonClass} ${activeTool === "Shape" ? "bg-white/20" : ""}`}
                  onClick={() => {
                    setOpenGroup(null);
                    setActiveTool("Shape");
                    setShapePickerOpen((open) => !open);
                    setCommandMenuOpen(false);
                  }}
                >
                  {icon}
                </button>
                {shapePickerOpen && (
                  <div role="menu" aria-label="Choose a shape" className={`${flyoutMenuClass} left-0`}>
                    {shapes.map((shape) => (
                      <button
                        key={shape.label}
                        type="button"
                        role="menuitemradio"
                        aria-label={shape.label}
                        aria-checked={selectedShape === shape.label}
                        className={`${flyoutMenuItemClass} ${selectedShape === shape.label ? "bg-white/15" : ""}`}
                        onClick={() => {
                          setSelectedShape(shape.label);
                          setActiveTool("Shape");
                          setShapePickerOpen(false);
                        }}
                      >
                        <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center">
                          {shape.icon}
                        </span>
                        <span className="flex-1 text-left">{shape.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          }
          return (
            <button
              key={label}
              aria-label="Command"
              aria-haspopup="menu"
              aria-expanded={commandMenuOpen}
              className={`${buttonClass} ${commandMenuOpen ? "bg-white/20" : ""}`}
              onClick={() => {
                setOpenGroup(null);
                setCommandMenuOpen((open) => !open);
                setShapePickerOpen(false);
              }}
            >
              {icon}
            </button>
          );
        })}
      </div>
      {showDrawingOptions && (
        <div
          role="toolbar"
          aria-label={activeTool === "Draw" ? "Drawing options" : "Selected drawing options"}
          className={`flex h-8 w-full items-center ${activeTool === "Draw" ? "justify-between" : "justify-center"}`}
        >
          {activeTool === "Draw" && (
            <div role="radiogroup" aria-label="Drawing tool" className="flex items-center gap-1">
              {DRAWING_MODES.map(({ mode, Icon, title }) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-label={mode}
                  title={title}
                  aria-checked={drawingMode === mode}
                  onClick={() => onDrawingModeChange(mode)}
                  className={`${buttonClass2} gap-1.5 pl-2 ${drawingMode === mode ? "bg-white/20" : "text-white/70"}`}
                >
                  <Icon aria-hidden="true" size={14} />
                  {mode}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center gap-1">
            <ColorField
              label="Drawing color"
              value={drawingColor}
              onChange={onDrawingColorChange}
              canvasColors={canvasColors}
              swatch
            />
            <div data-tool-group className="relative">
              <button
                type="button"
                aria-label={`Drawing width: ${drawingWidth}`}
                title="Drawing width"
                aria-haspopup="dialog"
                aria-expanded={openGroup === WIDTH_MENU}
                onClick={() => setOpenGroup(openGroup === WIDTH_MENU ? null : WIDTH_MENU)}
                className={`${buttonClass2} gap-1.5 px-2 ${openGroup === WIDTH_MENU ? "bg-white/20" : ""}`}
              >
                <span
                  aria-hidden="true"
                  className="w-4 rounded-full bg-white"
                  style={{ height: Math.min(8, Math.max(1.5, drawingWidth / 2)) }}
                />
                <span className="tabular-nums">{Math.round(drawingWidth * 10) / 10}</span>
              </button>
              {openGroup === WIDTH_MENU && (
                <div
                  role="dialog"
                  aria-label="Drawing width"
                  data-drawing-width-menu
                  className={`${flyoutMenuClass} -right-0.5 w-52 text-[11px] font-semibold`}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter") return;
                    setOpenGroup(null);
                    canvasRef.current?.focus({ preventScroll: true });
                  }}
                >
                  <div className="flex flex-col gap-2 p-1">
                    <div aria-hidden="true" className="flex h-12 items-center justify-center overflow-hidden rounded-lg bg-white/5">
                      <span
                        className="w-32 rounded-full bg-white"
                        style={{ height: Math.min(40, Math.max(1, drawingWidth)) }}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        aria-label="Drawing width slider"
                        min={1}
                        max={50}
                        step={1}
                        value={Math.min(50, Math.max(1, drawingWidth))}
                        onChange={(event) => onDrawingWidthChange(Number(event.target.value))}
                        className="min-w-0 flex-1 cursor-pointer accent-white"
                      />
                      <div className="w-11 flex-none">
                        <AppearanceField
                          label="Drawing width in pixels"
                          value={Math.round(drawingWidth * 10) / 10}
                          min={0.5}
                          max={200}
                          onChange={onDrawingWidthChange}
                        />
                      </div>
                      <span aria-hidden="true" className="-ml-1 text-white/50">px</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {commandMenuOpen && (
        <div
          role="menu"
          aria-label="Commands"
          className="grid w-full min-h-0 max-h-[calc(30dvh)] grid-cols-1 gap-1 overflow-y-auto overscroll-contain touch-pan-y"
        >
          {commands.map(({ label, shortcut }) => {
                const disabled =
                  (label === "Delete" && !selectedCanvasItem) ||
                  (label === "Copy" && !selectedCanvasItem) ||
                  (label === "Paste" && !hasCanvasClipboard && !isProjectId(projectId)) ||
                  (label === "Duplicate" &&
                    (!selectedCanvasItem || isApplyingCanvasHistory)) ||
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
                      if (label === "Copy" || label === "Paste" || label === "Duplicate") {
                        setCommandMenuOpen(false);
                        canvasRef.current?.focus({ preventScroll: true });
                        if (label === "Copy") onCopy();
                        else if (label === "Paste") onPaste();
                        else onDuplicate();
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
