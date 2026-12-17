"use client";

import {
  useCallback,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  ChevronDown,
  Film,
  Globe,
  Image as ImageIcon,
  RectangleHorizontal,
  Search,
  X,
} from "lucide-react";
import SidebarFlyout from "./SidebarFlyout";
import type { SidebarSearchResult } from "./types";
import { VscBrowser } from "react-icons/vsc";

type LayerFilter = "all" | "Image" | "Link" | "Video" | "Frame";

const FILTERS: {
  id: LayerFilter | "Text";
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
  return <RectangleHorizontal aria-hidden="true" size={13} className="shrink-0" />;
}

export default function LayersSearch({
  canRename,
  folderName,
  layerItems,
  onSearchQueryChange,
  onRenameFolder,
  onRenameLayer,
  onSelectSearchResult,
  searchQuery,
  searchResults,
  selectedLayerKey,
}: {
  canRename: boolean;
  folderName: string;
  layerItems: SidebarSearchResult[];
  onSearchQueryChange: (query: string) => void;
  onRenameFolder: (name: string) => void;
  onRenameLayer: (key: string, name: string) => void;
  onSelectSearchResult: (key: string) => void;
  searchQuery: string;
  searchResults: SidebarSearchResult[];
  selectedLayerKey: string | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<LayerFilter>("all");
  const [isMainFolderExpanded, setIsMainFolderExpanded] = useState(true);
  const [editingNameKey, setEditingNameKey] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeFlyout = useCallback(() => setIsOpen(false), []);
  const visibleResults = searchResults.filter(
    (result) => activeFilter === "all" || result.category === activeFilter,
  );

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

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 py-2">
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

      <div className="min-h-0 flex-1 overflow-y-auto rounded-md ">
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
            className="relative ml-4 flex flex-col gap-1 pl-3"
          >
            {layerItems.length > 0 && (
              <span
                aria-hidden="true"
                className="absolute bottom-3.5 left-0 top-0 w-[2px] bg-[#444]"
              />
            )}
            {layerItems.length === 0 ? (
              <p className="px-2 py-2 text-[10px] font-semibold text-white">
                No layers in this folder yet.
              </p>
            ) : (
              layerItems
                .slice()
                .reverse()
                .map((layer) => {
                  const isEditing = editingNameKey === layer.key;
                  return (
                    <div
                      key={layer.key}
                      className={`group relative flex min-w-0 items-center gap-1 rounded-md ${
                        selectedLayerKey === layer.key
                          ? "bg-white/15"
                          : "hover:bg-white/10"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute -left-3 top-3.5 h-[2px] w-3.5 bg-[#444]"
                      />
                      {isEditing ? (
                        <div className="flex h-7 min-w-0 flex-1 items-center gap-2 px-2">
                          <LayerIcon category={layer.category} />
                          <input
                            autoFocus
                            aria-label={`Rename ${layer.title}`}
                            maxLength={80}
                            value={nameDraft}
                            onChange={(event) =>
                              setNameDraft(event.target.value)
                            }
                            onBlur={commitEditingName}
                            onKeyDown={handleNameKeyDown}
                            className="h-7 min-w-0 flex-1 bg-transparent text-[10px] font-semibold text-white outline-none"
                          />
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            aria-label={`Focus ${layer.category}: ${layer.title}`}
                            aria-pressed={selectedLayerKey === layer.key}
                            onClick={() => onSelectSearchResult(layer.key)}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/60"
                          >
                            <LayerIcon category={layer.category} />
                          </button>
                          {canRename ? (
                            <button
                              type="button"
                              aria-label={`Rename ${layer.title}`}
                              onDoubleClick={() =>
                                startEditingName(layer.key, layer.title)
                              }
                              onKeyDown={(event) =>
                                handleRenameKeyDown(
                                  event,
                                  layer.key,
                                  layer.title,
                                )
                              }
                              className="h-7 min-w-0 flex-1 truncate rounded-md px-1 text-left text-[10px] font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/60"
                            >
                              {layer.title}
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Focus ${layer.category}: ${layer.title}`}
                              aria-pressed={selectedLayerKey === layer.key}
                              onClick={() => onSelectSearchResult(layer.key)}
                              className="h-8 min-w-0 flex-1 truncate rounded-md px-1 text-left text-[10px] font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/60"
                            >
                              {layer.title}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  );
                })
            )}
          </div>
        </div>
      </div>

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
              const filterId =
                filter.id === "Frame" || filter.id === "Text"
                  ? null
                  : filter.id;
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
