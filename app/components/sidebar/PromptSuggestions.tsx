import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { promptSuggestions } from "./constants";

type PromptSuggestionsProps = {
  visible: boolean;
  onSelect: (suggestion: string) => void;
};

export default function PromptSuggestions({
  visible,
  onSelect,
}: PromptSuggestionsProps) {
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!visible) return;

    const track = suggestionsRef.current;
    if (!track) return;

    const updateScrollState = () => {
      setCanScrollLeft(track.scrollLeft > 0);
      setCanScrollRight(
        track.scrollLeft + track.clientWidth < track.scrollWidth - 1,
      );
    };

    const resizeObserver = new ResizeObserver(updateScrollState);
    resizeObserver.observe(track);
    track.addEventListener("scroll", updateScrollState, { passive: true });
    updateScrollState();

    return () => {
      resizeObserver.disconnect();
      track.removeEventListener("scroll", updateScrollState);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="relative mb-2 min-w-0">
      <div
        ref={suggestionsRef}
        className="flex gap-1 overflow-x-auto whitespace-nowrap pr-7"
      >
        {promptSuggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            className="shrink-0 rounded-xs border border-white/10 bg-[#444] px-1 py- text-left text-[10px] font-semibold leading-4 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            onClick={() => onSelect(suggestion)}
          >
            {suggestion}
          </button>
        ))}
      </div>
      {canScrollLeft && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-[1] w-8 bg-gradient-to-r from-[#333] to-transparent"
        />
      )}
      {canScrollRight && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-[1] w-8 bg-gradient-to-l from-[#333] to-transparent"
        />
      )}
      {canScrollLeft && (
        <button
          type="button"
          aria-label="Scroll suggestions left"
          className="absolute left-0 top-1/2 z-[2] -translate-y-1/2 rounded-xs bg-[#555] p-0.5 text-white/60 transition-colors hover:text-white"
          onClick={() =>
            suggestionsRef.current?.scrollBy({
              left: -160,
              behavior: "smooth",
            })
          }
        >
          <ChevronLeft size={15} />
        </button>
      )}
      <button
        type="button"
        aria-label="Scroll suggestions right"
        disabled={!canScrollRight}
        className="absolute right-0 top-1/2 z-[2] -translate-y-1/2 rounded-xs bg-[#555] p-0.5 text-white/60 transition-colors hover:text-white disabled:opacity-40"
        onClick={() =>
          suggestionsRef.current?.scrollBy({
            left: 160,
            behavior: "smooth",
          })
        }
      >
        <ChevronRight size={14} />
      </button>
    </div>
  );
}
