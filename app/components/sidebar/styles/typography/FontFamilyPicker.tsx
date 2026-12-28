"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import type { GoogleFontMetadata } from "@/lib/google-fonts";
import SidebarFlyout from "../../SidebarFlyout";
import { loadGoogleFontStylesheet } from "../../../google-font-loader";

type FontCatalogResponse = {
  fonts: GoogleFontMetadata[];
};

type FontCategoryFilter =
  | "all"
  | "sans-serif"
  | "serif"
  | "monospace"
  | "display";

const CATEGORY_FILTERS: {
  id: FontCategoryFilter;
  label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "sans-serif", label: "Sans" },
  { id: "serif", label: "Serif" },
  { id: "monospace", label: "Mono" },
  { id: "display", label: "Other" },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isFontMetadata(value: unknown): value is GoogleFontMetadata {
  return (
    isRecord(value) &&
    typeof value.family === "string" &&
    typeof value.category === "string" &&
    isStringArray(value.variants) &&
    isStringArray(value.subsets)
  );
}

function isFontCatalogResponse(value: unknown): value is FontCatalogResponse {
  return (
    isRecord(value) &&
    Array.isArray(value.fonts) &&
    value.fonts.every(isFontMetadata)
  );
}

function getErrorMessage(value: unknown) {
  if (
    isRecord(value) &&
    typeof value.error === "string" &&
    value.error.trim()
  ) {
    return value.error;
  }

  return "Could not load the font list. Please try again.";
}

export default function FontFamilyPicker({
  selectedFont,
  mixed = false,
  onSelectFont,
  onPreviewFont,
}: {
  selectedFont: string;
  mixed?: boolean;
  onSelectFont: (font: GoogleFontMetadata) => void;
  onPreviewFont?: (font: GoogleFontMetadata | null) => void;
}) {
  const label = mixed ? "Mixed" : selectedFont;
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] =
    useState<FontCategoryFilter>("all");
  const [catalog, setCatalog] = useState<FontCatalogResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buttonRef = useRef<HTMLButtonElement>(null);
  const fontListRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef(onPreviewFont);
  useEffect(() => {
    previewRef.current = onPreviewFont;
  }, [onPreviewFont]);
  const clearPreview = useCallback(() => previewRef.current?.(null), []);
  const closeFlyout = useCallback(() => {
    clearPreview();
    setIsOpen(false);
  }, [clearPreview]);
  useEffect(() => clearPreview, [clearPreview]);
  useEffect(() => {
    if (!isOpen || isLoading) clearPreview();
  }, [clearPreview, isLoading, isOpen, categoryFilter]);
  const visibleFonts =
    catalog?.fonts.filter(
      (font) =>
        categoryFilter === "all" ||
        font.category === categoryFilter ||
        (categoryFilter === "display" && font.category === "handwriting"),
    ) ?? [];

  useEffect(() => {
    if (!isOpen) return;

    const controller = new AbortController();
    const timeout = window.setTimeout(
      () => {
        const params = new URLSearchParams();
        if (search.trim()) params.set("q", search.trim());

        setIsLoading(true);
        setError(null);
        void fetch(`/api/fonts?${params}`, { signal: controller.signal })
          .then(async (response) => {
            let result: unknown;

            try {
              result = await response.json();
            } catch {
              throw new Error("The font list returned an invalid response.");
            }

            if (!response.ok) throw new Error(getErrorMessage(result));
            if (!isFontCatalogResponse(result)) {
              throw new Error("The font list returned an invalid response.");
            }
            if (controller.signal.aborted) return;
            setCatalog(result);
          })
          .catch((requestError: unknown) => {
            if (controller.signal.aborted) return;

            setError(
              requestError instanceof Error
                ? requestError.message
                : "Could not load the font list. Please try again.",
            );
          })
          .finally(() => {
            if (!controller.signal.aborted) setIsLoading(false);
          });
      },
      search.trim() ? 200 : 0,
    );

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [isOpen, search]);

  useEffect(() => {
    const fontList = fontListRef.current;
    if (!isOpen || isLoading || error || !catalog || !fontList) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;

          const family = entry.target.getAttribute("data-google-font-family");
          if (family) loadGoogleFontStylesheet(family);
          observer.unobserve(entry.target);
        }
      },
      { root: fontList, rootMargin: "200px 0px" },
    );

    fontList
      .querySelectorAll("[data-google-font-family]")
      .forEach((fontRow) => observer.observe(fontRow));

    return () => observer.disconnect();
  }, [catalog, categoryFilter, error, isLoading, isOpen]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={`Font family: ${label}`}
        aria-expanded={isOpen}
        aria-controls="google-font-list"
        onClick={() => {
          clearPreview();
          setIsOpen((open) => !open);
        }}
        className="flex h-6 w-34 items-center justify-between gap-1 rounded bg-white/10 pl-2 pr-1 font-semibold capitalize text-white outline-none transition-colors duration-200 hover:bg-white/20 focus-visible:bg-white/20"
      >
        <span className="truncate">{label}</span>
        <ChevronDown size={12} aria-hidden="true" />
      </button>

      <SidebarFlyout
        anchorRef={buttonRef}
        ariaLabel="Google Fonts"
        id="google-font-list"
        isOpen={isOpen}
        onClose={closeFlyout}
      >
            <div className="flex items-center gap-1">
              {isSearching ? (
                <div className="flex flex-1 items-center gap-1 pb-1">
                  <label className="flex h-6 min-w-0 flex-1 items-center gap-2 rounded bg-white/10 px-1">
                    <Search size={14} className="shrink-0 text-white/50" />
                    <input
                      autoFocus
                      type="search"
                      aria-label="Search Google Fonts"
                      placeholder="Search fonts"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-white outline-none placeholder:text-white/40 [&::-webkit-search-cancel-button]:hidden"
                    />
                  </label>
                  <button
                    type="button"
                    aria-label="Close search"
                    onClick={() => {
                      setIsSearching(false);
                      setSearch("");
                    }}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-white/10 text-white/50 outline-none hover:text-white"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    aria-label="Search fonts"
                    onClick={() => {
                      setCategoryFilter("all");
                      setIsSearching(true);
                    }}
                    className="mb-1 flex h-6 w-6 shrink-0 items-center justify-center rounded bg-white/10 outline-none transition-colors hover:bg-white/20"
                  >
                    <Search size={14} className="shrink-0 text-white/50" />
                  </button>
                  <div
                    role="group"
                    aria-label="Filter fonts by category"
                    className="flex w-full shrink-0 gap-1 pb-1 text-[10px] font-semibold uppercase tracking-tight text-[#999]"
                  >
                    {CATEGORY_FILTERS.map((filter) => (
                      <button
                        key={filter.id}
                        type="button"
                        aria-pressed={categoryFilter === filter.id}
                        onClick={() => setCategoryFilter(filter.id)}
                        className={`flex h-6 items-center justify-center rounded px-2 font-semibold uppercase outline-none transition-colors duration-200 ${
                          categoryFilter === filter.id
                            ? "bg-white/10 text-white"
                            : "hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        {filter.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div
              ref={fontListRef}
              aria-live="polite"
              onPointerLeave={clearPreview}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  clearPreview();
                }
              }}
              className="min-h-0 flex-1 overflow-y-auto p-1"
            >
              {isLoading && (
                <div role="status">
                  <span className="sr-only">Loading fonts</span>
                  {Array.from({ length: 16 }, (_, index) => (
                    <div
                      key={index}
                      aria-hidden="true"
                      className="mb-1 flex h-[30px] items-center px-2"
                    >
                      <div
                        className="h-3 animate-pulse rounded bg-white/10 motion-reduce:animate-none"
                        style={{
                          width: `${[55, 40, 70, 48, 62, 35][index % 6]}%`,
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
              {error && (
                <p
                  role="alert"
                  className="px-3 py-2 text-center text-[10px] font-semibold"
                >
                  {error}
                </p>
              )}
              {!isLoading && !error && catalog && visibleFonts.length === 0 && (
                <p className="px-3 py-2 text-center text-[10px] font-semibold">
                  No fonts found.
                </p>
              )}
              {!isLoading &&
                !error &&
                visibleFonts.map((font) => (
                  <button
                    key={font.family}
                    type="button"
                    aria-pressed={!mixed && selectedFont === font.family}
                    onPointerEnter={(event) => {
                      if (event.pointerType !== "touch") onPreviewFont?.(font);
                    }}
                    onFocus={(event) => {
                      if (event.currentTarget.matches(":focus-visible")) {
                        onPreviewFont?.(font);
                      }
                    }}
                    onClick={() => {
                      clearPreview();
                      onSelectFont(font);
                    }}
                    className={`mb-1 flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-[12px] font-semibold text-white outline-none transition-colors hover:bg-white/10 focus-visible:bg-white/20 ${
                      !mixed && selectedFont === font.family ? "bg-white/10" : ""
                    }`}
                  >
                    <span
                      className="truncate"
                      data-google-font-family={font.family}
                      style={{ fontFamily: `"${font.family}", sans-serif` }}
                    >
                      {font.family}
                    </span>
                  </button>
                ))}
            </div>
      </SidebarFlyout>
    </>
  );
}
