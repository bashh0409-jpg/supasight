"use client";

import {
  useCallback,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  Eye,
  EyeOff,
  Film,
  Globe,
  Image as ImageIcon,
  Pencil,
  RectangleHorizontal,
  StickyNote,
  Search,
  Type,
  X,
} from "lucide-react";
import SidebarFlyout from "./SidebarFlyout";
import type { LayerDrop, SidebarSearchResult } from "./types";
import { useLayerDrag } from "./use-layer-drag";
import { VscBrowser } from "react-icons/vsc";

type LayerFilter = "all" | "Image" | "Link" | "Video" | "Frame" | "Text";

const FILTERS: {
  id: LayerFilter;
  label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "Image", label: "Images" },
  { id: "Link", label: "Links" },
  { id: "Video", label: "Videos" },
  { id: "Frame", label: "Frame" },
  { id: "Text", label: "Text" },
];

function LayerIcon({ category }: { category: SidebarSearchResult["category"] }) {
  if (category === "Link") {
    return <Globe aria-hidden="true" size={13} className="shrink-0 text-white/60" />;
  }
  if (category === "Video") {
    return <Film aria-hidden="true" size={13} className="shrink-0" />;
  }
  if (category === "Image") {
    return <ImageIcon aria-hidden="true" size={13} className="shrink-0" />;
  }
  if (category === "Text") {
    return <Type aria-hidden="true" size={13} className="shrink-0" />;
  }
  if (category === "Drawing") {
    return <Pencil aria-hidden="true" size={13} className="shrink-0" />;
  }
  if (category === "Note") {
    return <StickyNote aria-hidden="true" size={13} className="shrink-0" />;
  }
  return <RectangleHorizontal aria-hidden="true" size={13} className="shrink-0" />;
}

export default function LayersSearch({
  canRename,
  folderName,
  layerItems,
  onSearchQueryChange,
  onRenameFolder,
  onRenameLayer,
  onToggleLayerLock,
  onToggleLayerVisibility,
  onLayerContextMenu,
  onMoveLayers,
  onSelectSearchResult,
  searchQuery,
  searchResults,
  selectedLayerKey,
  selectedLayerKeys,
}: {
  selectedLayerKeys?: string[];
  canRename: boolean;
  folderName: string;
  layerItems: SidebarSearchResult[];
  onSearchQueryChange: (query: string) => void;
  onRenameFolder: (name: string) => void;
  onRenameLayer: (key: string, name: string) => void;
  onToggleLayerLock: (key: string) => void;
  onToggleLayerVisibility: (key: string) => void;
  onLayerContextMenu: (key: string, x: number, y: number) => void;
  onMoveLayers: (keys: string[], drop: LayerDrop) => void;
  onSelectSearchResult: (key: string, additive?: boolean) => void;
  searchQuery: string;
  searchResults: SidebarSearchResult[];
  selectedLayerKey: string | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const isSelected = (key: string) =>
    selectedLayerKeys ? selectedLayerKeys.includes(key) : selectedLayerKey === key;
  const [activeFilter, setActiveFilter] = useState<LayerFilter>("all");
  const [isMainFolderExpanded, setIsMainFolderExpanded] = useState(true);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  const toggleCollapsed = (key: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const [editingNameKey, setEditingNameKey] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeFlyout = useCallback(() => setIsOpen(false), []);
  const visibleResults = searchResults.filter(
    (result) => activeFilter === "all" || result.category === activeFilter,
  );
  const layerItemKeys = new Set(layerItems.map((layer) => layer.key));
  const layerChildren = new Map<string, SidebarSearchResult[]>();
  const orderedLayers = layerItems.slice().reverse();
  for (const layer of orderedLayers) {
    if (!layer.parentKey || !layerItemKeys.has(layer.parentKey)) continue;
    const children = layerChildren.get(layer.parentKey) ?? [];
    children.push(layer);
    layerChildren.set(layer.parentKey, children);
  }
  for (const children of layerChildren.values()) {
    if (children.every((child) => child.flowIndex !== undefined)) {
      children.sort((a, b) => a.flowIndex! - b.flowIndex!);
    }
  }
  const rootLayers = orderedLayers.filter(
    (layer) => !layer.parentKey || !layerItemKeys.has(layer.parentKey),
  );
  const { drag, startDrag, scrollRef } = useLayerDrag({
    layers: layerItems,
    children: layerChildren,
    roots: rootLayers,
    selected: selectedLayerKeys ?? (selectedLayerKey ? [selectedLayerKey] : []),
    collapsed,
    onMove: onMoveLayers,
  });
  const indicator = drag?.indicator ?? null;
  const draggedLayer = drag ? layerItems.find((layer) => layer.key === drag.keys[0]) : null;

  const startEditingName = (key: string, name: string) => {
    setEditingNameKey(key);
    setNameDraft(name);
  };
  const handleRenameKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    key: string,
    name: string,
  ) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      startEditingName(key, name);
    }
  };
  const cancelEditingName = () => setEditingNameKey(null);
  const commitEditingName = () => {
    const name = nameDraft.trim();
    if (editingNameKey && name) {
      if (editingNameKey === "folder") {
        onRenameFolder(name);
      } else {
        onRenameLayer(editingNameKey, name);
      }
    }
    setEditingNameKey(null);
  };
  const handleNameKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancelEditingName();
    }
  };
  const renderLayer = (
    layer: SidebarSearchResult,
    index: number,
    siblings: SidebarSearchResult[],
    parentLocked = false,
    parentHidden = false,
  ): ReactNode => {
    const isHidden = Boolean(layer.hidden);
    const isCollapsed = collapsed.has(layer.key);
    const isEditing = editingNameKey === layer.key;
    const isLocked = Boolean(layer.locked);
    const children = layerChildren.get(layer.key) ?? [];
    const isLast = index === siblings.length - 1;

    return (
      <div
        key={layer.key}
        className={`relative ${drag?.keys.includes(layer.key) ? "opacity-40" : ""}`}
      >
        {indicator?.key === layer.key && indicator.position !== "inside" && (
          <span
            aria-hidden="true"
            data-layer-drop={indicator.position}
            className={`pointer-events-none absolute inset-x-0 z-10 h-0.5 rounded-full bg-sky-400 ${
              indicator.position === "above" ? "-top-[3px]" : "-bottom-[3px]"
            }`}
          />
        )}
        {!isLast && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 -left-3 top-0 w-px bg-[#555]"
          />
        )}
        <div
          data-layer-row={layer.key}
          data-layer-drop={
            indicator?.key === layer.key && indicator.position === "inside" ? "inside" : undefined
          }
          onPointerDown={(event) => {
            if (!isEditing) startDrag(event, layer.key);
          }}
          onContextMenu={(event) => {
            if (isEditing) return;
            event.preventDefault();
            onLayerContextMenu(layer.key, event.clientX, event.clientY);
          }}
          className={`group relative flex min-w-0 touch-none select-none items-center gap-1 rounded-md ${
            indicator?.key === layer.key && indicator.position === "inside"
              ? "bg-sky-400/15 ring-1 ring-inset ring-sky-400"
              : isSelected(layer.key)
                ? "bg-white/15"
                : drag
                  ? ""
                  : "hover:bg-white/10"
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-3 bottom-1/2 top-0 w-2.5 rounded-bl-[3px] border-b border-l border-[#555]"
          />
          {isEditing ? (
            <div className="flex h-7 min-w-0 flex-1 items-center gap-2 px-2">
              <LayerIcon category={layer.category} />
              <input
                autoFocus
                aria-label={`Rename ${layer.title}`}
                maxLength={80}
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                onBlur={commitEditingName}
                onKeyDown={handleNameKeyDown}
                className="h-7 min-w-0 flex-1 bg-transparent text-[10px] font-semibold text-white outline-none"
              />
            </div>
          ) : (
            <>
              {children.length > 0 ? (
                <button
                  type="button"
                  data-layer-action
                  aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${layer.title}`}
                  title={isCollapsed ? "Expand" : "Collapse"}
                  aria-expanded={!isCollapsed}
                  onClick={() => toggleCollapsed(layer.key)}
                  className={`group/toggle flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/70 hover:text-white ${isHidden || parentHidden ? "opacity-40" : ""}`}
                >
                  <span className={isCollapsed ? "hidden" : "flex group-hover/toggle:hidden group-focus-visible/toggle:hidden"}>
                    <LayerIcon category={layer.category} />
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    size={13}
                    className={isCollapsed ? "-rotate-90" : "hidden group-hover/toggle:block group-focus-visible/toggle:block"}
                  />
                </button>
              ) : (
                <button
                  type="button"
                  aria-label={`Focus ${layer.category}: ${layer.title}`}
                  aria-pressed={isSelected(layer.key)}
                  onClick={(event) =>
                    onSelectSearchResult(layer.key, event.shiftKey)
                  }
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/60 ${isHidden || parentHidden ? "opacity-40" : ""}`}
                >
                  <LayerIcon category={layer.category} />
                </button>
              )}
              {canRename ? (
                <button
                  type="button"
                  aria-label={`Focus ${layer.category}: ${layer.title}`}
                  aria-pressed={isSelected(layer.key)}
                  title="Double-click to rename"
                  onClick={(event) => {
                    if (event.detail > 1) return;
                    onSelectSearchResult(layer.key, event.shiftKey);
                  }}
                  onDoubleClick={() => startEditingName(layer.key, layer.title)}
                  onKeyDown={(event) =>
                    handleRenameKeyDown(event, layer.key, layer.title)
                  }
                  className={`h-7 min-w-0 flex-1 truncate rounded-md px-1 text-left text-[10px] font-semibold text-white focus-visible:outline focus-visible:outline- focus-visible:outline-white/0 ${isHidden || parentHidden ? "opacity-40" : ""}`}
                >
                  {layer.title}
                </button>
              ) : (
                <button
                  type="button"
                  aria-label={`Focus ${layer.category}: ${layer.title}`}
                  aria-pressed={isSelected(layer.key)}
                  onClick={(event) =>
                    onSelectSearchResult(layer.key, event.shiftKey)
                  }
                  className={`h-7 min-w-0 flex-1 truncate rounded-md px-1 text-left text-[10px] font-semibold text-white focus-visible: focus-visible:outline-2 focus-visible:outline-white/60 ${isHidden || parentHidden ? "opacity-40" : ""}`}
                >
                  {layer.title}
                </button>
              )}
              <button
                type="button"
                data-layer-action
                aria-label={`${isHidden ? "Show" : "Hide"} ${layer.title}`}
                title={isHidden ? "Show layer" : parentHidden ? "Hidden by a parent frame" : "Hide layer"}
                aria-pressed={isHidden}
                onClick={() => onToggleLayerVisibility(layer.key)}
                className={`-mr-1 flex h-5 w-5 shrink-0 items-center justify-center rounded outline-none transition-opacity hover:bg-white/15 hover:text-white focus-visible:opacity-100 ${
                  isHidden ? "text-white/80" : "text-white/50 opacity-0 group-hover:opacity-100"
                }`}
              >
                {isHidden || parentHidden ? <EyeOff aria-hidden="true" size={13} /> : <Eye aria-hidden="true" size={13} />}
              </button>
              {parentLocked && !isLocked ? (
                <span
                  title="Locked by a parent frame"
                  className="mr-1 flex h-5 w-5 shrink-0 items-center justify-center text-white/30"
                >
                  <svg
                    width="70%"
                    height="70%"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M17 10V8C17 5.23858 14.7614 3 12 3C9.23858 3 7 5.23858 7 8V10M12 14.5V16.5M8.8 21H15.2C16.8802 21 17.7202 21 18.362 20.673C18.9265 20.3854 19.3854 19.9265 19.673 19.362C20 18.7202 20 17.8802 20 16.2V14.8C20 13.1198 20 12.2798 19.673 11.638C19.3854 11.0735 18.9265 10.6146 18.362 10.327C17.7202 10 16.8802 10 15.2 10H8.8C7.11984 10 6.27976 10 5.63803 10.327C5.07354 10.6146 4.6146 11.0735 4.32698 11.638C4 12.2798 4 13.1198 4 14.8V16.2C4 17.8802 4 18.7202 4.32698 19.362C4.6146 19.9265 5.07354 20.3854 5.63803 20.673C6.27976 21 7.11984 21 8.8 21Z"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              ) : (
                <button
                  type="button"
                  data-layer-lock
                  aria-label={`${isLocked ? "Unlock" : "Lock"} ${layer.title}`}
                  title={isLocked ? "Unlock layer" : "Lock layer"}
                  aria-pressed={isLocked}
                  onClick={() => onToggleLayerLock(layer.key)}
                  className={`mr-1 flex h-5 w-5 shrink-0 items-center justify-center rounded outline-none transition-opacity hover:bg-white/15 hover:text-white focus-visible:opacity-100 focus-visible:ring-1 focus-visible:ring-white/60 ${
                    isLocked
                      ? "text-white/80"
                      : "text-white/50 opacity-0 group-hover:opacity-100"
                  }`}
                >
                  {isLocked ? (
                    <svg
                      width="70%"
                      height="70%"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M17 10V8C17 5.23858 14.7614 3 12 3C9.23858 3 7 5.23858 7 8V10M12 14.5V16.5M8.8 21H15.2C16.8802 21 17.7202 21 18.362 20.673C18.9265 20.3854 19.3854 19.9265 19.673 19.362C20 18.7202 20 17.8802 20 16.2V14.8C20 13.1198 20 12.2798 19.673 11.638C19.3854 11.0735 18.9265 10.6146 18.362 10.327C17.7202 10 16.8802 10 15.2 10H8.8C7.11984 10 6.27976 10 5.63803 10.327C5.07354 10.6146 4.6146 11.0735 4.32698 11.638C4 12.2798 4 13.1198 4 14.8V16.2C4 17.8802 4 18.7202 4.32698 19.362C4.6146 19.9265 5.07354 20.3854 5.63803 20.673C6.27976 21 7.11984 21 8.8 21Z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    <svg
                      width="70%"
                      height="70%"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M7 10V8C7 5.23858 9.23858 3 12 3C14.0503 3 15.8124 4.2341 16.584 6M12 14.5V16.5M8.8 21H15.2C16.8802 21 17.7202 21 18.362 20.673C18.9265 20.3854 19.3854 19.9265 19.673 19.362C20 18.7202 20 17.8802 20 16.2V14.8C20 13.1198 20 12.2798 19.673 11.638C19.3854 11.0735 18.9265 10.6146 18.362 10.327C17.7202 10 16.8802 10 15.2 10H8.8C7.11984 10 6.27976 10 5.63803 10.327C5.07354 10.6146 4.6146 11.0735 4.32698 11.638C4 12.2798 4 13.1198 4 14.8V16.2C4 17.8802 4 18.7202 4.32698 19.362C4.6146 19.9265 5.07354 20.3854 5.63803 20.673C6.27976 21 7.11984 21 8.8 21Z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </button>
              )}
            </>
          )}
        </div>
        {children.length > 0 && !isCollapsed && (
          <div
            role="group"
            aria-label={`${layer.title} contents`}
            className="relative ml-3.5 flex flex-col gap-1 pl-3"
          >
            {children.map((child, childIndex) =>
              renderLayer(
                child,
                childIndex,
                children,
                parentLocked || isLocked,
                parentHidden || isHidden,
              ),
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      onMouseDown={(event) => {
        if ((event.target as HTMLElement).closest("button")) {
          event.preventDefault();
        }
      }}
      className="flex min-h-0 flex-1 flex-col gap-2 py-2 [&_*]:[-webkit-tap-highlight-color:transparent] [&_button]:outline-none [&_button]:focus:outline-none [&_button]:focus-visible:outline-none [&_button]:ring-0 [&_button]:active:bg-transparent [&_button]:focus:bg-transparent [&_button]:focus-visible:bg-transparent"
    >
      <section className="flex w-full items-center justify-between gap-2 px-2">
        <h2 className="min-w-0 flex-1 text-left text-sm font-semibold text-white">
          Layers
        </h2>
        <button
          ref={buttonRef}
          type="button"
          aria-label="Search layers"
          aria-expanded={isOpen}
          aria-controls="canvas-layer-search"
          onClick={() => setIsOpen((open) => !open)}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/10 text-white/70 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/40"
        >
          <Search size={16} aria-hidden="true" />
        </button>
      </section>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto rounded-md ">
        <div className="flex flex-col gap-1 p-1">
          <div className="group flex min-w-0 items-center gap-1 rounded-md pr-1 transition-colors hover:bg-white/10">
            <button
              type="button"
              aria-label={`${isMainFolderExpanded ? "Collapse" : "Expand"} ${folderName} folder`}
              aria-expanded={isMainFolderExpanded}
              aria-controls="canvas-main-layers"
              onClick={() => setIsMainFolderExpanded((expanded) => !expanded)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/50 hover:text-white"
            >
              <ChevronDown
                aria-hidden="true"
                size={14}
                className={`transition-transform ${
                  isMainFolderExpanded ? "" : "-rotate-90"
                }`}
              />
            </button>
            <VscBrowser aria-hidden="true" size={14} className="shrink-0" />
            {editingNameKey === "folder" ? (
              <input
                autoFocus
                aria-label={`Rename ${folderName} folder`}
                maxLength={80}
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                onBlur={commitEditingName}
                onKeyDown={handleNameKeyDown}
                className="h-7 min-w-0 flex-1 bg-transparent px-1 text-[10px] font-mono uppercase text-white outline-none"
              />
            ) : canRename ? (
              <button
                type="button"
                aria-label={`Rename ${folderName} folder`}
                onDoubleClick={() => startEditingName("folder", folderName)}
                onKeyDown={(event) =>
                  handleRenameKeyDown(event, "folder", folderName)
                }
                className="min-w-0 flex-1 truncate px-1 text-left text-[10px] font-mono uppercase font-semibold text-white"
              >
                {folderName}
              </button>
            ) : (
              <span className="min-w-0 flex-1 truncate px-1 text-[10px] font-mono uppercase text-white">
                {folderName}
              </span>
            )}
          </div>
          <div
            id="canvas-main-layers"
            hidden={!isMainFolderExpanded}
            role="group"
            aria-label="Layers in Main folder"
            className="relative ml-3.5 flex flex-col gap-1 pl-3"
          >
            {rootLayers.length > 0 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-1 left-0 h-1 w-px bg-[#555]"
              />
            )}
            {rootLayers.length === 0 ? (
              <p className="px-2 py-2 text-[10px] font-semibold text-white">
                No layers in this folder yet.
              </p>
            ) : (
              rootLayers.map((layer, index) => renderLayer(layer, index, rootLayers))
            )}
          </div>
        </div>
      </div>

      {drag && draggedLayer && createPortal(
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 flex max-w-40 items-center gap-1.5 rounded-md bg-[#222] px-2 py-1 text-[10px] font-semibold text-white shadow-lg ring-1 ring-white/15"
          style={{ left: drag.x + 12, top: drag.y + 8 }}
        >
          <LayerIcon category={draggedLayer.category} />
          <span className="truncate">
            {drag.keys.length > 1 ? `${drag.keys.length} layers` : draggedLayer.title}
          </span>
        </div>,
        document.body,
      )}

      <SidebarFlyout
        anchorRef={buttonRef}
        ariaLabel="Search canvas layers"
        id="canvas-layer-search"
        isOpen={isOpen}
        maxHeight={520}
        onClose={closeFlyout}
        width={276}
      >
        <div className="flex min-w-0 flex-col gap-1 pb-1">
          <div className="flex min-w-0 items-center gap-1">
            <label className="flex h-7 min-w-0 flex-1 items-center gap-2 rounded bg-white/10 px-2">
              <Search size={14} className="shrink-0 text-white/50" />
              <input
                autoFocus
                type="search"
                aria-label="Search canvas layers"
                placeholder="Search layers"
                value={searchQuery}
                onChange={(event) => onSearchQueryChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && visibleResults[0]) {
                    event.preventDefault();
                    onSelectSearchResult(visibleResults[0].key);
                    closeFlyout();
                  }
                }}
                className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-white outline-none placeholder:text-white/40 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear layer search"
                  onClick={() => onSearchQueryChange("")}
                  className="shrink-0 text-white/50 transition-colors hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </label>
            <button
              type="button"
              aria-label="Close layer search"
              onClick={closeFlyout}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-white/10 text-white/50 outline-none transition-colors hover:bg-white/20 hover:text-white"
            >
              <X size={14} />
            </button>
          </div>

          <div
            role="group"
            aria-label="Filter canvas layers"
            className="flex w-full min-w-0 items-center gap-1 overflow-x-auto overscroll-x-contain whitespace-nowrap text-[10px] font-semibold uppercase tracking-tight text-[#999]"
          >
            {FILTERS.map((filter) => {
              const filterId = filter.id === "Frame" ? null : filter.id;
              const isActive = filterId !== null && activeFilter === filterId;

              return (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={filterId === null ? undefined : isActive}
                  disabled={filterId === null}
                  title={filterId === null ? "Coming soon" : undefined}
                  onClick={() => {
                    if (filterId !== null) setActiveFilter(filterId);
                  }}
                  className={`h-6 shrink-0 rounded px-2 font-semibold uppercase outline-none transition-colors duration-200 ${
                    filterId === null
                      ? "cursor-not-allowed text-white/25"
                      : isActive
                        ? "bg-white/10 text-white"
                        : "hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </div>

        <div aria-live="polite" className="min-h-0 flex-1 overflow-y-auto p-1">
          {!searchQuery.trim() ? (
            <p className="flex h-full items-center justify-center px-3 py-2 text-center text-[10px] font-semibold text-white/60">
              Search this canvas by filename, source URL, link, or shape.
            </p>
          ) : visibleResults.length === 0 ? (
            <p className="px-3 py-4 font-semibold text-center text-xs text-white">
              No results found.
            </p>
          ) : (
            <>
              <p className="px-2 py-1 text-[11px] font-semibold text-white/50">
                {visibleResults.length > 50
                  ? `Showing the first 50 of ${visibleResults.length} results`
                  : `${visibleResults.length} ${visibleResults.length === 1 ? "result" : "results"}`}
              </p>
              <div
                role="group"
                aria-label="Canvas search results"
                className="flex flex-col gap-1"
              >
                {visibleResults.slice(0, 50).map((result) => (
                  <button
                    key={result.key}
                    type="button"
                    aria-label={`Focus ${result.category}: ${result.title}`}
                    className="flex w-full min-w-0 items-center gap-1 rounded-md px-2 py-2 text-left transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/60"
                    onClick={() => {
                      onSelectSearchResult(result.key);
                      closeFlyout();
                    }}
                  >
                    <LayerIcon category={result.category} />
                    <span className="block min-w-0 flex-1 truncate text-[10px] font-semibold uppercase text-white">
                      {result.title}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </SidebarFlyout>
    </div>
  );
}
