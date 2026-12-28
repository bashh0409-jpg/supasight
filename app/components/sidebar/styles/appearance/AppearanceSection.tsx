"use client";

import { useState, type ReactNode } from "react";
import { Minus, Plus, Scan, SquareRoundCorner } from "lucide-react";
import type { CanvasAppearanceUpdate } from "@/lib/canvas-appearance";
import type { AppearanceSettings } from "../../types";
import ColorField from "../controls/ColorField";
import StyleField from "../controls/StyleField";
import StyleSection from "../StyleSection";

export function AppearanceField({
  label,
  indicator,
  suffix,
  value,
  min = 0,
  max = 2000,
  onChange,
}: {
  label: string;
  indicator?: ReactNode;
  suffix?: string;
  value: number | null;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (next: number) => Math.min(max, Math.max(min, next));

  return (
    <div
      title={label}
      className="relative flex h-6 w-full min-w-0 items-center rounded bg-white/10 transition-colors duration-200 hover:bg-white/20 focus-within:bg-white/20"
    >
      {indicator && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1.5 flex text-[9px] font-semibold uppercase text-white/50"
        >
          {indicator}
        </span>
      )}
      <input
        type="text"
        inputMode={min < 0 ? "text" : "decimal"}
        aria-label={label}
        value={draft ?? (value === null ? "" : String(value))}
        placeholder={value === null ? "Mixed" : undefined}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          const text = event.target.value.replace(",", ".").replace("%", "");
          if (min >= 0 && text.includes("-")) return;
          setDraft(text);
          const next = Number(text);
          if (text.trim() && Number.isFinite(next) && next >= min) onChange(clamp(next));
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === "Escape") {
            event.currentTarget.blur();
          } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            const step = (event.shiftKey ? 10 : 1) * (event.key === "ArrowUp" ? 1 : -1);
            setDraft(null);
            onChange(clamp((value ?? 0) + step));
          }
        }}
        className={`h-full w-full min-w-0 bg-transparent font-semibold text-white outline-none placeholder:text-white/60 ${
          indicator ? "pl-5" : "pl-2"
        } ${suffix ? "pr-4" : "pr-1.5"}`}
      />
      {suffix && value !== null && (
        <span aria-hidden="true" className="pointer-events-none absolute right-1.5 text-white/50">
          {suffix}
        </span>
      )}
    </div>
  );
}

function EffectField({
  label,
  name,
  color,
  canvasColors,
  onColor,
  onAdd,
  onRemove,
}: {
  label: string;
  name: string;
  color: string | null;
  canvasColors: string[];
  onColor: (color: string) => void;
  onAdd: () => void;
  onRemove: () => void;
}) {
  return (
    <StyleField label={label}>
      <div className="flex w-full max-w-44 items-center gap-1">
        {color !== null ? (
          <>
            <div className="min-w-0 flex-1 [&>button]:w-full">
              <ColorField
                label={`${label} color`}
                value={color}
                canvasColors={canvasColors}
                onChange={onColor}
              />
            </div>
            <button
              type="button"
              aria-label={`Remove ${name}`}
              title={`Remove ${name}`}
              onClick={onRemove}
              className="flex h-6 w-6 flex-none items-center justify-center rounded bg-white/10 text-white outline-none transition-colors hover:bg-white/20 focus-visible:bg-white/20"
            >
              <Minus aria-hidden="true" size={12} />
            </button>
          </>
        ) : (
          <button
            type="button"
            aria-label={`Add ${name}`}
            onClick={onAdd}
            className="flex h-6 w-full items-center gap-1 rounded bg-white/10 px-1.5 text-white/70 outline-none transition-colors hover:bg-white/20 hover:text-white focus-visible:bg-white/20"
          >
            <Plus aria-hidden="true" size={12} />
            Add {name}
          </button>
        )}
      </div>
    </StyleField>
  );
}

type CornerIndex = 0 | 1 | 2 | 3;

const CORNERS: { index: CornerIndex; label: string; rotation: number }[] = [
  { index: 0, label: "Top left radius", rotation: 0 },
  { index: 1, label: "Top right radius", rotation: 90 },
  { index: 3, label: "Bottom left radius", rotation: 270 },
  { index: 2, label: "Bottom right radius", rotation: 180 },
];

const TRIANGLE_CORNERS: { index: CornerIndex; label: string; rotation: number }[] = [
  { index: 0, label: "Top radius", rotation: 45 },
  { index: 3, label: "Bottom left radius", rotation: 270 },
  { index: 2, label: "Bottom right radius", rotation: 180 },
];

function CornerIcon({ rotation }: { rotation: number }) {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" style={{ transform: `rotate(${rotation}deg)` }}>
      <path d="M2 9V5a3 3 0 0 1 3-3h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export default function AppearanceSection({
  settings,
  canvasColors,
  onUpdate,
}: {
  settings: AppearanceSettings;
  canvasColors: string[];
  onUpdate: (update: CanvasAppearanceUpdate) => void;
}) {
  const { stroke, shadow, corners } = settings;
  const [individualCorners, setIndividualCorners] = useState(() =>
    corners.some((corner) => corner !== corners[0]),
  );
  return (
    <StyleSection title="Appearance">
      <StyleField label="Opacity">
        <div className="w-full max-w-44">
          <AppearanceField
            label="Layer opacity"
            suffix="%"
            max={100}
            value={settings.opacity}
            onChange={(opacity) => onUpdate({ opacity })}
          />
        </div>
      </StyleField>

      {settings.canRound && (
        <StyleField label="Radius">
          <div className="flex w-full max-w-44 items-start gap-1">
            {individualCorners ? (
              <div className="grid min-w-0 flex-1 grid-cols-2 gap-1">
                {(settings.isTriangle ? TRIANGLE_CORNERS : CORNERS).map(({ index, label, rotation }) => (
                  <AppearanceField
                    key={index}
                    label={label}
                    indicator={<CornerIcon rotation={rotation} />}
                    value={corners[index]}
                    onChange={(value) => onUpdate({ corner: { index, value } })}
                  />
                ))}
              </div>
            ) : (
              <AppearanceField
                label="Corner radius"
                indicator={<SquareRoundCorner size={10} />}
                value={settings.radius}
                onChange={(radius) => onUpdate({ radius })}
              />
            )}
            <button
              type="button"
              aria-label="Individual corners"
              title="Individual corners"
              aria-pressed={individualCorners}
              onClick={() => setIndividualCorners((open) => !open)}
              className={`flex h-6 w-6 flex-none items-center justify-center rounded text-white outline-none transition-colors hover:bg-white/20 focus-visible:bg-white/20 ${
                individualCorners ? "bg-white/30" : "bg-white/10"
              }`}
            >
              <Scan aria-hidden="true" size={12} />
            </button>
          </div>
        </StyleField>
      )}

      {settings.canStroke && (
      <EffectField
        label="Stroke"
        name="stroke"
        color={stroke?.color ?? null}
        canvasColors={canvasColors}
        onColor={(color) => onUpdate({ stroke: { color } })}
        onAdd={() => onUpdate({ stroke: {} })}
        onRemove={() => onUpdate({ stroke: null })}
      />
      )}
      {settings.canStroke && stroke && (
        <StyleField label="Weight">
          <div className="w-full max-w-44">
            <AppearanceField
              label="Stroke weight"
              max={200}
              value={stroke.width}
              onChange={(width) => onUpdate({ stroke: { width } })}
            />
          </div>
        </StyleField>
      )}

      <EffectField
        label="Shadow"
        name="shadow"
        color={shadow?.color ?? null}
        canvasColors={canvasColors}
        onColor={(color) => onUpdate({ shadow: { color } })}
        onAdd={() => onUpdate({ shadow: {} })}
        onRemove={() => onUpdate({ shadow: null })}
      />
      {shadow && (
        <>
          <StyleField label="Offset">
            <div className="flex w-full max-w-44 items-center gap-1">
              <AppearanceField
                label="Shadow X offset"
                indicator="x"
                min={-2000}
                value={shadow.x}
                onChange={(x) => onUpdate({ shadow: { x } })}
              />
              <AppearanceField
                label="Shadow Y offset"
                indicator="y"
                min={-2000}
                value={shadow.y}
                onChange={(y) => onUpdate({ shadow: { y } })}
              />
            </div>
          </StyleField>
          <StyleField label="Blur">
            <div className="w-full max-w-44">
              <AppearanceField
                label="Shadow blur"
                value={shadow.blur}
                onChange={(blur) => onUpdate({ shadow: { blur } })}
              />
            </div>
          </StyleField>
        </>
      )}
    </StyleSection>
  );
}
