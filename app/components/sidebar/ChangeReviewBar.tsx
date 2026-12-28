import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { AgentCanvasChange } from "./types";
import type { AgentGeneratedImage } from "@/lib/ai/types";

type ChangeReviewBarProps = {
  changes: AgentCanvasChange[] | null;
  generatedImages: AgentGeneratedImage[];
  isApplying: boolean;
  onApply: () => void;
  onDiscard: () => void;
};

function describeChange(change: AgentCanvasChange) {
  const updates: string[] = [];
  if (change.create) updates.push(`new ${change.create}`);
  if (change.text !== undefined && !change.create) updates.push(`text "${change.text.slice(0, 40)}"`);
  if (change.x !== undefined) updates.push(`x ${Math.round(change.x)}`);
  if (change.y !== undefined) updates.push(`y ${Math.round(change.y)}`);
  if (change.width !== undefined) {
    updates.push(`width ${Math.round(change.width)}`);
  }
  if (change.height !== undefined) {
    updates.push(`height ${Math.round(change.height)}`);
  }
  if (change.fill !== undefined) updates.push(`fill ${change.fill}`);
  const typography = change.typography;
  if (typography) {
    if (typography.fontFamily) updates.push(typography.fontFamily);
    if (typography.fontSize) updates.push(`${typography.fontSize}px`);
    if (typography.fontWeight) updates.push(`weight ${typography.fontWeight}`);
    if (typography.color) updates.push(typography.color);
    if (typography.textAlign) updates.push(`align ${typography.textAlign}`);
    if (updates.length === 0) updates.push("typography");
  }
  if (change.autoLayout === null) updates.push("remove auto layout");
  else if (change.autoLayout) {
    const { direction, gap, padding } = change.autoLayout;
    updates.push(
      ["auto layout", direction, gap !== undefined ? `gap ${gap}` : null, padding !== undefined ? `padding ${padding}` : null]
        .filter(Boolean)
        .join(" "),
    );
  }
  if (change.sizingX) updates.push(`width ${change.sizingX}`);
  if (change.sizingY) updates.push(`height ${change.sizingY}`);
  if (change.crop === null) updates.push("remove crop");
  else if (change.crop) updates.push("crop");
  if (change.grade === null) updates.push("reset grade");
  else if (change.grade) updates.push("color grade");
  if (change.video === null) updates.push("reset playback");
  else if (change.video) {
    if (change.video.start !== undefined || change.video.end !== undefined) updates.push("trim");
    if (change.video.speed !== undefined) updates.push(`${change.video.speed}x`);
    if (change.video.volume !== undefined) updates.push(`volume ${change.video.volume}%`);
  }
  return updates.join(" · ");
}

export default function ChangeReviewBar({
  changes,
  generatedImages,
  isApplying,
  onApply,
  onDiscard,
}: ChangeReviewBarProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!changes?.length && generatedImages.length === 0) return null;
  const previewCount = (changes?.length ?? 0) + generatedImages.length;

  return (
    <section
      aria-label="Review canvas preview"
      className="mx-auto pb-0.5 w-[97%] rounded-t-lg border border-b-0 border-[#666] bg-[#333] px-1 font-semibold text-white"
    >
      <div className="flex min-h-6 items-center justify-center gap-1">
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-label={isExpanded ? "Hide change details" : "Review changes"}
          className="flex min-w-0 flex-1 items-center gap-1 text-left text-[11px]"
          onClick={() => setIsExpanded((expanded) => !expanded)}
        >
          {isExpanded ? (
            <ChevronDown size={14} aria-hidden="true" className="shrink-0" />
          ) : (
            <ChevronRight size={14} aria-hidden="true" className="shrink-0" />
          )}
          <span className="truncate">
            {previewCount}{" "}
            {previewCount === 1 ? "previewed change" : "previewed changes"}
          </span>
        </button>
        <div role="group" aria-label="Change decision" className="flex gap-1">
          <button
            type="button"
            disabled={isApplying}
            aria-label="Decline all proposed changes"
            className="whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] transition-colors hover:bg-[#e8e8e8] hover:text-[#333] disabled:opacity-50"
            onClick={onDiscard}
          >
            Undo
          </button>
          <button
            type="button"
            disabled={isApplying}
            aria-label="Keep all previewed changes"
            className="whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] transition-colors hover:bg-[#e8e8e8] hover:text-[#333] disabled:opacity-50"
            onClick={onApply}
          >
           Keep
          </button>
          <button
            type="button"
            aria-pressed={isExpanded}
            className={`whitespace-nowrap  rounded px-2 text-[10px] transition-colors ${
              isExpanded
                ? "bg-[#d9d9d9] text-[#222]"
                : "bg-[#e5e5e5] text-[#333] hover:bg-[#d9d9d9]"
            }`}
            onClick={() => setIsExpanded((expanded) => !expanded)}
          >
            Review
          </button>
        </div>
      </div>
      {isExpanded && (
        <>
          <ul className="max-h-36 space-y-1 overflow-y-auto border-t border-[#666] py-1">
            {(changes ?? []).map((change) => (
              <li key={change.targetKey} className="text-[10px] leading-4">
                <p className="font-semibold">{change.targetName}</p>
                <p className="text-white/60">{describeChange(change)}</p>
                <p className="text-white/50">{change.rationale}</p>
              </li>
            ))}
            {generatedImages.map((image) => (
              <li key={image.sourceKey} className="text-[10px] leading-4">
                <code className="rounded-sm mx-0.5 border border-amber-400/20 bg-amber-400/10 px-0.5 font-mono text-[0.875em] text-amber-300">
                  {image.fileName}
                </code>
                <p className="text-white/60">New image beside the original</p>
              </li>
            ))}
          </ul>
          <span className="sr-only" aria-live="polite">
            Review selected
          </span>
        </>
      )}
    </section>
  );
}
