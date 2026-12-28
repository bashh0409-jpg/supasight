"use client";

import {
  hasCanvasTextDecoration,
  type CanvasTextDecorations,
  type CanvasTextTypographyUpdate,
} from "@/lib/canvas-text";
import { DECORATION_OPTIONS } from "./config";

export default function DecorationControl({
  decorations,
  mixed = false,
  onChange,
}: {
  decorations: CanvasTextDecorations;
  mixed?: boolean;
  onChange: (update: CanvasTextTypographyUpdate) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Decoration"
      className="flex w-full max-w-34 gap-0.5 rounded bg-white/10 p-1"
    >
      {DECORATION_OPTIONS.map(({ value, label, Icon }) => {
        const active =
          value === "none"
            ? !mixed && decorations === "none"
            : hasCanvasTextDecoration(decorations, value);
        return (
          <button
            key={value}
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={active}
            onClick={() =>
              onChange(
                value === "none"
                  ? { decoration: "none" }
                  : { decorationToggle: { decoration: value, enabled: !active } },
              )
            }
            className={`flex h-5 flex-1 items-center justify-center rounded-xs text-white outline-none transition-colors duration-200 focus-visible:bg-white/20 ${
              active ? "bg-white/20" : "hover:bg-white/10"
            }`}
          >
            <Icon size={16} />
          </button>
        );
      })}
    </div>
  );
}
