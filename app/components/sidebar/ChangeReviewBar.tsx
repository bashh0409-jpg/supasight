import { ChevronRight } from "lucide-react";
import type { ChangeDecision } from "./types";

type ChangeReviewBarProps = {
  decision: ChangeDecision;
  onDecisionChange: (decision: ChangeDecision) => void;
};

export default function ChangeReviewBar({
  decision,
  onDecisionChange,
}: ChangeReviewBarProps) {
  return (
    <>
      {decision !== "allowed" && decision !== "rejected" && (
        <section
          aria-label="Review proposed changes"
          className="mx-auto flex min-h-6 w-[97%] items-center justify-center gap-1 rounded-t-lg border border-b-0 border-[#666] bg-[#333] px-1 font-semibold text-white"
        >
          <ChevronRight size={14} aria-hidden="true" className="shrink-0" />
          <span className="mr-auto whitespace-nowrap tect text-[11px]">
            2 files
          </span>
          <div
            role="group"
            aria-label="Change decision"
            className="flex font-semibold gap-1"
          >
            <button
              type="button"
              aria-label="Undo all changes"
              className="whitespace-nowrap rounded-xs px-1.5 py text-[10px] transition-colors hover:bg-[#e8e8e8] hover:text-[#333]"
              onClick={() => onDecisionChange("rejected")}
            >
              Undo All
            </button>
            <button
              type="button"
              aria-label="Keep all changes"
              className="whitespace-nowrap rounded-xs px-1.5 text-[10px] transition-colors hover:bg-[#e8e8e8] hover:text-[#333]"
              onClick={() => onDecisionChange("allowed")}
            >
              Keep All
            </button>
            <button
              type="button"
              aria-pressed={decision === "reviewing"}
              className={`whitespace-nowrap rounded-xs px-2  text-[10px] transition-colors ${
                decision === "reviewing"
                  ? "bg-[#d9d9d9] text-[#222]"
                  : "bg-[#e5e5e5] text-[#333] hover:bg-[#d9d9d9]"
              }`}
              onClick={() => onDecisionChange("reviewing")}
            >
              Review
            </button>
          </div>
        </section>
      )}
      <span className="sr-only" aria-live="polite">
        {decision === "allowed"
          ? "All changes kept"
          : decision === "rejected"
            ? "All changes undone"
            : decision === "reviewing"
              ? "Review selected"
              : ""}
      </span>
    </>
  );
}
