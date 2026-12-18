"use client";

import { Ratio, SquareDimensions } from "lucide-react";
import ColorField from "./styles/controls/ColorField";
import NumberField from "./styles/controls/NumberField";
import StyleField from "./styles/controls/StyleField";
import StyleSection from "./styles/StyleSection";
import type { LayoutSettings, LayoutSettingsUpdate } from "./types";

const WIDTH_PRESETS = [320, 390, 768, 1024, 1280, 1440, 1920];
const HEIGHT_PRESETS = [568, 720, 844, 900, 1024, 1080, 1200];

export default function LayoutPanel({
  selectedLayout,
  canvasColors,
  onUpdateLayout,
  onCommitLayout,
}: {
  selectedLayout: LayoutSettings | null;
  canvasColors: string[];
  onUpdateLayout: (update: LayoutSettingsUpdate) => void;
  onCommitLayout: () => void;
}) {
  return (
    <StyleSection title="Layout">
      <StyleField label="Dimensions">
        <div className="flex w-full max-w-44 items-center gap-1">
          <NumberField
            label={`${selectedLayout?.kind === "image" ? "Image" : "Frame"} width`}
            indicator="w"
            value={selectedLayout ? Number(selectedLayout.width.toFixed(2)) : 0}
            presets={WIDTH_PRESETS}
            min={1}
            disabled={!selectedLayout}
            onChange={(width) => onUpdateLayout({ width })}
            onCommit={onCommitLayout}
          />
          <NumberField
            label={`${selectedLayout?.kind === "image" ? "Image" : "Frame"} height`}
            indicator="h"
            value={
              selectedLayout ? Number(selectedLayout.height.toFixed(2)) : 0
            }
            presets={HEIGHT_PRESETS}
            min={1}
            disabled={!selectedLayout}
            onChange={(height) => onUpdateLayout({ height })}
            onCommit={onCommitLayout}
          />
          <button
            type="button"
            aria-label={
              selectedLayout?.aspectLocked
                ? "Unlock aspect ratio"
                : "Lock aspect ratio"
            }
            title={
              selectedLayout?.aspectLocked
                ? "Unlock aspect ratio"
                : "Lock aspect ratio"
            }
            aria-pressed={selectedLayout?.aspectLocked ?? false}
            disabled={!selectedLayout}
            onClick={() =>
              selectedLayout &&
              onUpdateLayout({ aspectLocked: !selectedLayout.aspectLocked })
            }
            className="flex h-6 w-6 flex-none items-center justify-center rounded bg-white/10 text-white transition-colors hover:bg-white/20 disabled:cursor-default disabled:opacity-50"
          >
            {selectedLayout?.aspectLocked ? (
              <Ratio aria-hidden="true" size={12} />
            ) : (
              <SquareDimensions aria-hidden="true" size={12} />
            )}
          </button>
        </div>
      </StyleField>
      {selectedLayout?.kind === "frame" && (
        <StyleField label="Fill">
          <ColorField
            label="Frame fill"
            value={selectedLayout.fill ?? "#ffffff"}
            canvasColors={canvasColors}
            onChange={(fill) => onUpdateLayout({ fill })}
          />
        </StyleField>
      )}
    </StyleSection>
  );
}
