"use client";

import ColorField from "./styles/controls/ColorField";
import NumberField from "./styles/controls/NumberField";
import StyleField from "./styles/controls/StyleField";
import StyleSection from "./styles/StyleSection";
import type { FrameSettings, FrameSettingsUpdate } from "./types";

const WIDTH_PRESETS = [320, 390, 768, 1024, 1280, 1440, 1920];
const HEIGHT_PRESETS = [568, 720, 844, 900, 1024, 1080, 1200];

export default function LayoutPanel({
  selectedFrame,
  onUpdateFrame,
}: {
  selectedFrame: FrameSettings | null;
  onUpdateFrame: (update: FrameSettingsUpdate) => void;
}) {
  return (
    <StyleSection title="Layout">
      <StyleField label="Dimensions">
        <div className="flex w-full max-w-34 gap-1">
          <NumberField
            label="Frame width"
            value={selectedFrame?.width ?? 0}
            presets={WIDTH_PRESETS}
            min={1}
            disabled={!selectedFrame}
            onChange={(width) => onUpdateFrame({ width })}
          />
          <NumberField
            label="Frame height"
            value={selectedFrame?.height ?? 0}
            presets={HEIGHT_PRESETS}
            min={1}
            disabled={!selectedFrame}
            onChange={(height) => onUpdateFrame({ height })}
          />
        </div>
      </StyleField>
      <StyleField label="Fill">
        <ColorField
          label="Frame fill"
          value={selectedFrame?.fill ?? "#ffffff"}
          onChange={(fill) => onUpdateFrame({ fill })}
          disabled={!selectedFrame}
        />
      </StyleField>
    </StyleSection>
  );
}
