"use client";

import { RotateCcw } from "lucide-react";
import {
  type CanvasAppearanceUpdate,
  type CanvasCropSide,
  type CanvasImageFit,
} from "@/lib/canvas-appearance";
import type { AppearanceSettings } from "../../types";
import { AppearanceField } from "../appearance/AppearanceSection";
import SelectField from "../controls/SelectField";
import StyleField from "../controls/StyleField";
import StyleSection from "../StyleSection";

type Props = {
  media: NonNullable<AppearanceSettings["media"]>;
  onUpdate: (update: CanvasAppearanceUpdate) => void;
};

const FITS: { value: CanvasImageFit; label: string }[] = [
  { value: "stretch", label: "Stretch" },
  { value: "cover", label: "Fill" },
  { value: "contain", label: "Fit" },
];

const CROP_FIELDS: { side: CanvasCropSide; label: string }[] = [
  { side: "top", label: "Top" },
  { side: "right", label: "Right" },
  { side: "left", label: "Left" },
  { side: "bottom", label: "Bottom" },
];

export function ResetButton({ label, disabled, onClick }: { label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-6 w-6 flex-none items-center justify-center rounded bg-white/10 text-white outline-none transition-colors hover:bg-white/20 focus-visible:bg-white/20 disabled:opacity-40 disabled:hover:bg-white/10"
    >
      <RotateCcw aria-hidden="true" size={11} />
    </button>
  );
}

export function ImageSection({ media, onUpdate }: Props) {
  const cropped = Object.values(media.crop).some((value) => value > 0);
  return (
    <StyleSection title="Image">
      <StyleField label="Fill mode">
        <div className="w-full max-w-44">
          <SelectField
            label="Image fill mode"
            value={media.fit}
            options={FITS}
            onChange={(value) => {
              const fit = FITS.find((option) => option.value === value)?.value;
              if (fit) onUpdate({ fit });
            }}
          />
        </div>
      </StyleField>
      <StyleField label="Crop">
        <div className="flex w-full max-w-44 items-start gap-1">
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-1">
            {CROP_FIELDS.map(({ side, label }) => (
              <AppearanceField
                key={side}
                label={`Crop ${label.toLowerCase()}`}
                indicator={label[0]}
                suffix="%"
                max={95}
                value={media.crop[side]}
                onChange={(value) => onUpdate({ crop: { [side]: value } })}
              />
            ))}
          </div>
          <ResetButton label="Reset crop" disabled={!cropped} onClick={() => onUpdate({ crop: null })} />
        </div>
      </StyleField>
    </StyleSection>
  );
}

