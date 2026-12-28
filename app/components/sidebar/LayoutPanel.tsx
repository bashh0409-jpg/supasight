"use client";

import { Minus, Plus, Ratio, SquareDimensions } from "lucide-react";
import { AppearanceField } from "./styles/appearance/AppearanceSection";
import ColorField from "./styles/controls/ColorField";
import NumberField from "./styles/controls/NumberField";
import StyleField from "./styles/controls/StyleField";
import StyleSection from "./styles/StyleSection";
import type { LayoutSettings, LayoutSettingsUpdate } from "./types";

const WIDTH_PRESETS = [320, 390, 768, 1024, 1280, 1440, 1920];
const HEIGHT_PRESETS = [568, 720, 844, 900, 1024, 1080, 1200];

function AddPaint({ name, onAdd }: { name: string; onAdd: () => void }) {
  return (
    <button
      type="button"
      aria-label={`Add ${name}`}
      onClick={onAdd}
      className="flex h-6 w-full items-center gap-1 rounded bg-white/10 px-1.5 text-white/70 outline-none transition-colors hover:bg-white/20 hover:text-white focus-visible:bg-white/20"
    >
      <Plus aria-hidden="true" size={12} />
      Add {name}
    </button>
  );
}

function RemovePaint({ name, onRemove }: { name: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      aria-label={`Remove ${name}`}
      title={`Remove ${name}`}
      onClick={onRemove}
      className="flex h-6 w-6 flex-none items-center justify-center rounded bg-white/10 text-white outline-none transition-colors hover:bg-white/20 focus-visible:bg-white/20"
    >
      <Minus aria-hidden="true" size={12} />
    </button>
  );
}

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
  const kindLabel = selectedLayout
    ? `${selectedLayout.kind[0].toUpperCase()}${selectedLayout.kind.slice(1)}`
    : "Frame";
  return (
    <StyleSection title="Layout">
      <StyleField label="Dimensions">
        <div className="flex w-full max-w-44 items-center gap-1">
          <NumberField
            label={`${kindLabel} width`}
            indicator="w"
            value={selectedLayout ? Number(selectedLayout.width.toFixed(2)) : 0}
            presets={WIDTH_PRESETS}
            min={1}
            disabled={!selectedLayout}
            onChange={(width) => onUpdateLayout({ width })}
            onCommit={onCommitLayout}
          />
          <NumberField
            label={`${kindLabel} height`}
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
      {selectedLayout && selectedLayout.kind !== "image" && selectedLayout.kind !== "drawing" && (
        <StyleField label="Fill">
          <ColorField
            label={`${kindLabel} fill`}
            value={selectedLayout.fill ?? "#ffffff"}
            canvasColors={canvasColors}
            onChange={(fill) => onUpdateLayout({ fill })}
          />
        </StyleField>
      )}
      {selectedLayout?.shapeFill !== undefined && (
        <StyleField label="Fill">
          <div className="flex w-full max-w-44 items-center gap-1">
            {selectedLayout.fillEnabled ? (
              <>
                <div className="min-w-0 flex-1 [&>button]:w-full">
                  <ColorField
                    label="Drawing fill"
                    value={selectedLayout.shapeFill}
                    canvasColors={canvasColors}
                    onChange={(shapeFill) => onUpdateLayout({ shapeFill })}
                  />
                </div>
                <RemovePaint name="fill" onRemove={() => onUpdateLayout({ fillEnabled: false })} />
              </>
            ) : (
              <AddPaint name="fill" onAdd={() => onUpdateLayout({ fillEnabled: true })} />
            )}
          </div>
        </StyleField>
      )}
      {selectedLayout?.kind === "drawing" && (
        <StyleField label="Stroke">
          <div className="flex w-full max-w-44 items-center gap-1">
            {selectedLayout.strokeEnabled ? (
              <>
                <div className="min-w-0 flex-1 [&>button]:w-full [&>button>svg]:hidden">
                  <ColorField
                    label="Drawing stroke"
                    value={selectedLayout.fill ?? "#ffffff"}
                    canvasColors={canvasColors}
                    onChange={(fill) => onUpdateLayout({ fill })}
                  />
                </div>
                <div className="w-10 flex-none">
                  <AppearanceField
                    label="Stroke width"
                    value={selectedLayout.strokeWidth ?? 4}
                    min={0.5}
                    max={200}
                    onChange={(strokeWidth) => onUpdateLayout({ strokeWidth })}
                  />
                </div>
                <RemovePaint name="stroke" onRemove={() => onUpdateLayout({ strokeEnabled: false })} />
              </>
            ) : (
              <AddPaint name="stroke" onAdd={() => onUpdateLayout({ strokeEnabled: true })} />
            )}
          </div>
        </StyleField>
      )}
    </StyleSection>
  );
}
