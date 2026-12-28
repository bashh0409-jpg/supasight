"use client";

import { useEffect, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Eye } from "lucide-react";
import {
  CANVAS_GRADE_FIELDS,
  CANVAS_HSL_BANDS,
  CANVAS_HSL_CHANNELS,
  CANVAS_HSL_FIELDS,
  getCanvasGradeFilter,
  getCanvasGradeRange,
  type CanvasAppearanceUpdate,
  type CanvasGrade,
  type CanvasGradeField,
  type CanvasGradeWheel,
  type CanvasHslBand,
} from "@/lib/canvas-appearance";
import type { AppearanceSettings } from "../../types";
import { AppearanceField } from "../appearance/AppearanceSection";
import SelectField from "../controls/SelectField";
import StyleField from "../controls/StyleField";
import StyleSection from "../StyleSection";
import { ResetButton } from "./MediaSections";
import { setCanvasGradeCompare } from "./grade-compare";

const PRESETS: { value: string; label: string; grade: CanvasGrade }[] = [
  { value: "none", label: "Original", grade: {} },
  { value: "warm", label: "Warm", grade: { temperature: 35, saturation: 10, contrast: 8 } },
  { value: "cool", label: "Cool", grade: { temperature: -35, saturation: -5, contrast: 8 } },
  { value: "vivid", label: "Vivid", grade: { saturation: 35, contrast: 18, shadows: 10 } },
  { value: "cinematic", label: "Cinematic", grade: { contrast: 15, saturation: -10, liftX: -40, liftY: -40, gainX: 35, gainY: 55 } },
  { value: "film", label: "Film", grade: { contrast: -10, saturation: -20, temperature: 15, fade: 30, highlights: -15 } },
  { value: "mono", label: "Mono", grade: { saturation: -100, contrast: 15 } },
];

const WHEELS: { wheel: CanvasGradeWheel; label: string; hint: string }[] = [
  { wheel: "lift", label: "Lift", hint: "Shadows" },
  { wheel: "gamma", label: "Gamma", hint: "Midtones" },
  { wheel: "gain", label: "Gain", hint: "Highlights" },
];

const TABS = ["Wheels", "Tone", "Color"] as const;
type Tab = (typeof TABS)[number];

const TAB_FIELDS: Record<Exclude<Tab, "Wheels">, CanvasGradeField[]> = {
  Tone: ["exposure", "brightness", "contrast", "highlights", "shadows", "fade", "vignette", "grain"],
  Color: ["temperature", "tint", "saturation", "hue"],
};

const TRACKS: Partial<Record<CanvasGradeField, string>> = {
  temperature: "linear-gradient(to right, #3b82f6, #d4d4d8, #f59e0b)",
  tint: "linear-gradient(to right, #22c55e, #d4d4d8, #d946ef)",
  saturation: "linear-gradient(to right, #737373, #ef4444)",
  hue: "linear-gradient(to right, #0ff, #00f, #f0f, #f00, #ff0, #0f0, #0ff)",
};

const SLIDER =
  "h-1 min-w-0 cursor-pointer appearance-none rounded-full bg-white/15 [&::-moz-range-thumb]:h-2.5 [&::-moz-range-thumb]:w-2.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow";

const WHEEL_BACKGROUND =
  "radial-gradient(circle closest-side, #2a2a2a 0%, rgba(42,42,42,0.85) 35%, rgba(42,42,42,0.15) 100%), conic-gradient(#ff3b3b, #ffd23b, #3bff5a, #3bfff0, #3b5bff, #f03bff, #ff3b3b)";

function clampWheel(x: number, y: number) {
  const length = Math.max(100, Math.hypot(x, y));
  return { x: Math.round((x / length) * 100), y: Math.round((y / length) * 100) };
}

function ColorWheel({
  wheel,
  label,
  hint,
  grade,
  onChange,
}: {
  wheel: CanvasGradeWheel;
  label: string;
  hint: string;
  grade: CanvasGrade;
  onChange: (grade: CanvasGrade) => void;
}) {
  const xKey = `${wheel}X` as const;
  const yKey = `${wheel}Y` as const;
  const x = grade[xKey] ?? 0;
  const y = grade[yKey] ?? 0;
  const level = grade[wheel] ?? 0;
  const move = (nextX: number, nextY: number) => {
    const next = clampWheel(nextX, nextY);
    onChange({ [xKey]: next.x, [yKey]: next.y });
  };
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const radius = rect.width / 2;
    move(((event.clientX - rect.left - radius) / radius) * 100, ((radius - (event.clientY - rect.top)) / radius) * 100);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 2;
    const offsets: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const offset = offsets[event.key];
    if (offset) {
      event.preventDefault();
      move(x + offset[0], y + offset[1]);
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      move(0, 0);
    }
  };

  return (
    <div className="flex min-w-0 flex-col items-center gap-1.5">
      <button
        type="button"
        title={`Reset ${label}`}
        aria-label={`Reset ${label}`}
        onClick={() => onChange({ [xKey]: 0, [yKey]: 0, [wheel]: 0 })}
        className="flex flex-col items-center rounded px-1 text-white outline-none hover:bg-white/10 focus-visible:bg-white/10"
      >
        <span>{label}</span>
        <span className="text-[9px] text-white/45">{hint}</span>
      </button>
      <div
        role="slider"
        tabIndex={0}
        aria-label={`${label} color wheel`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(Math.hypot(x, y))}
        aria-valuetext={`${x}, ${y}`}
        title="Drag to tint. Double-click to reset."
        data-grade-wheel={wheel}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          point(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) point(event);
        }}
        onDoubleClick={() => move(0, 0)}
        onKeyDown={onKeyDown}
        className="relative aspect-square w-full max-w-20 cursor-crosshair touch-none rounded-full outline-none ring-1 ring-white/15 focus-visible:ring-white/60"
        style={{ background: WHEEL_BACKGROUND }}
      >
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-1 top-1/2 h-px bg-white/10" />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-1 left-1/2 w-px bg-white/10" />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
          style={{ left: `${50 + x * 0.44}%`, top: `${50 - y * 0.44}%` }}
        />
      </div>
      <input
        type="range"
        aria-label={`${label} level`}
        title={`${label} brightness. Double-click to reset.`}
        min={-100}
        max={100}
        step={1}
        value={level}
        onChange={(event) => onChange({ [wheel]: Number(event.target.value) })}
        onDoubleClick={() => onChange({ [wheel]: 0 })}
        className={`${SLIDER} w-full`}
      />
      <AppearanceField label={`${label} level value`} min={-100} max={100} value={level} onChange={(next) => onChange({ [wheel]: next })} />
    </div>
  );
}

function GradeSlider({
  label,
  name = label,
  value,
  min = -100,
  max = 100,
  track,
  onChange,
}: {
  label: string;
  name?: string;
  value: number;
  min?: number;
  max?: number;
  track?: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex w-full items-center gap-2">
      <span className="w-18 flex-none">{label}</span>
      <input
        type="range"
        aria-label={name}
        title="Double-click to reset"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        onDoubleClick={() => onChange(0)}
        className={`${SLIDER} flex-1`}
        style={track ? { background: track } : undefined}
      />
      <div className="w-11 flex-none">
        <AppearanceField label={`${name} value`} min={min} max={max} value={value} onChange={onChange} />
      </div>
    </div>
  );
}

const HSL_LABELS = { Hue: "Hue", Sat: "Saturation", Lum: "Luminance" } as const;

function HslMixer({ grade, onChange }: { grade: CanvasGrade; onChange: (grade: CanvasGrade) => void }) {
  const [bandId, setBandId] = useState<CanvasHslBand>("red");
  const band = CANVAS_HSL_BANDS.find((item) => item.id === bandId)!;
  const edited = CANVAS_HSL_FIELDS.some((field) => grade[field]);
  const tracks = {
    Hue: `linear-gradient(to right, hsl(${band.hue - 30} 80% 55%), hsl(${band.hue} 80% 55%), hsl(${band.hue + 30} 80% 55%))`,
    Sat: `linear-gradient(to right, #737373, ${band.color})`,
    Lum: `linear-gradient(to right, hsl(${band.hue} 60% 15%), ${band.color}, hsl(${band.hue} 80% 85%))`,
  };
  return (
    <div className="mt-2 flex w-full flex-col gap-2 border-t border-white/10 pt-3">
      <div className="flex w-full items-center justify-between">
        <span>HSL mixer <span className="text-white/45">{band.label}</span></span>
        <ResetButton
          label="Reset HSL mixer"
          disabled={!edited}
          onClick={() => onChange(Object.fromEntries(CANVAS_HSL_FIELDS.map((field) => [field, 0])))}
        />
      </div>
      <div role="group" aria-label="HSL color" className="flex w-full justify-between">
        {CANVAS_HSL_BANDS.map((item) => {
          const active = item.id === bandId;
          const changed = CANVAS_HSL_CHANNELS.some((channel) => grade[`${item.id}${channel}`]);
          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              aria-pressed={active}
              title={item.label}
              onClick={() => setBandId(item.id)}
              className={`relative flex h-6 w-6 items-center justify-center rounded-full outline-none transition-colors hover:bg-white/10 focus-visible:bg-white/15 ${active ? "ring-1 ring-white" : ""}`}
            >
              <span className="h-3.5 w-3.5 rounded-full" style={{ background: item.color }} />
              {changed && <span aria-hidden="true" className="absolute -bottom-1 h-1 w-1 rounded-full bg-sky-400" />}
            </button>
          );
        })}
      </div>
      {CANVAS_HSL_CHANNELS.map((channel) => {
        const field = `${band.id}${channel}` as const;
        return (
          <div key={field} data-hsl-channel={channel} className="w-full">
            <GradeSlider label={HSL_LABELS[channel]} name={`${band.label} ${HSL_LABELS[channel].toLowerCase()}`} value={grade[field] ?? 0} track={tracks[channel]} onChange={(next) => onChange({ [field]: next })} />
          </div>
        );
      })}
    </div>
  );
}

function ToneCurve({ grade }: { grade: CanvasGrade }) {
  const filter = getCanvasGradeFilter(Object.keys(grade).length > 0 ? grade : { exposure: 0 });
  if (!filter) return null;
  const colors = ["#f87171", "#4ade80", "#60a5fa"];
  const same = filter.tables.every((table) => table === filter.tables[0]);
  const path = (values: number[]) =>
    values.map((value, index) => `${index ? "L" : "M"}${(index / (values.length - 1)) * 100} ${100 - value * 100}`).join("");
  return (
    <svg
      aria-hidden="true"
      data-grade-curve
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="h-24 w-full rounded-md bg-black/25"
    >
      {[25, 50, 75].map((at) => (
        <path key={at} d={`M${at} 0V100M0 ${at}H100`} stroke="rgba(255,255,255,0.06)" vectorEffect="non-scaling-stroke" />
      ))}
      <path d="M0 100L100 0" stroke="rgba(255,255,255,0.15)" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
      {(same ? [0] : [0, 1, 2]).map((channel) => (
        <path
          key={channel}
          d={path(filter.channels[channel])}
          fill="none"
          stroke={same ? "rgba(255,255,255,0.85)" : colors[channel]}
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

export default function ColorGradingSection({
  media,
  onUpdate,
}: {
  media: NonNullable<AppearanceSettings["media"]>;
  onUpdate: (update: CanvasAppearanceUpdate) => void;
}) {
  const [tab, setTab] = useState<Tab>("Wheels");
  const { grade } = media;
  const graded = Object.keys(grade).length > 0;
  const preset = PRESETS.find((option) =>
    CANVAS_GRADE_FIELDS.every((field) => (option.grade[field] ?? 0) === (grade[field] ?? 0)),
  );
  const update = (next: CanvasGrade) => onUpdate({ grade: next });
  const isEdited = (name: Tab) =>
    name === "Wheels"
      ? WHEELS.some(({ wheel }) => grade[wheel] || grade[`${wheel}X`] || grade[`${wheel}Y`])
      : TAB_FIELDS[name].some((field) => grade[field]) || (name === "Color" && CANVAS_HSL_FIELDS.some((field) => grade[field]));
  useEffect(() => () => setCanvasGradeCompare([]), []);
  const stopCompare = () => setCanvasGradeCompare([]);

  return (
    <StyleSection title="Color grading">
      <StyleField label="Look">
        <div className="flex w-full max-w-44 items-center gap-1">
          <div className="min-w-0 flex-1">
            <SelectField
              label="Color grading look"
              value={preset?.value ?? "custom"}
              options={preset ? PRESETS : [{ value: "custom", label: "Custom" }, ...PRESETS]}
              onChange={(value) => {
                const next = PRESETS.find((option) => option.value === value);
                if (next) onUpdate({ replaceGrade: next.grade });
              }}
            />
          </div>
          <button
            type="button"
            aria-label="Hold to compare with the original"
            title="Hold to compare with the original"
            disabled={!graded}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              setCanvasGradeCompare(media.ids);
            }}
            onPointerUp={stopCompare}
            onPointerCancel={stopCompare}
            onLostPointerCapture={stopCompare}
            onKeyDown={(event) => {
              if (event.key === " " || event.key === "Enter") {
                event.preventDefault();
                setCanvasGradeCompare(media.ids);
              }
            }}
            onKeyUp={stopCompare}
            onBlur={stopCompare}
            className="flex h-6 w-6 flex-none touch-none items-center justify-center rounded bg-white/10 text-white outline-none transition-colors hover:bg-white/20 focus-visible:bg-white/20 active:bg-white/30 disabled:opacity-40 disabled:hover:bg-white/10"
          >
            <Eye aria-hidden="true" size={11} />
          </button>
          <ResetButton label="Reset color grading" disabled={!graded} onClick={() => onUpdate({ grade: null })} />
        </div>
      </StyleField>

      <StyleField label="Adjust">
        <div role="tablist" aria-label="Color grading controls" className="flex w-full max-w-44 rounded bg-white/10 p-0.5">
          {TABS.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={tab === name}
              onClick={() => setTab(name)}
              className={`flex h-6 flex-1 items-center justify-center gap-1 rounded-sm outline-none transition-colors focus-visible:bg-white/20 ${
                tab === name ? "bg-white/20 text-white" : "text-white/55 hover:text-white"
              }`}
            >
              {name}
              {isEdited(name) && <span aria-hidden="true" className="h-1 w-1 rounded-full bg-sky-400" />}
            </button>
          ))}
        </div>
      </StyleField>

      <div role="tabpanel" aria-label={tab} className="flex w-full flex-col gap-2 pt-1">
        {tab === "Wheels" ? (
          <div className="grid w-full grid-cols-3 gap-2">
            {WHEELS.map((item) => (
              <ColorWheel key={item.wheel} {...item} grade={grade} onChange={update} />
            ))}
          </div>
        ) : (
          <>
            {tab === "Tone" && <ToneCurve grade={grade} />}
            {TAB_FIELDS[tab].map((field) => {
              const range = getCanvasGradeRange(field);
              return (
                <GradeSlider
                  key={field}
                  label={field[0].toUpperCase() + field.slice(1)}
                  value={grade[field] ?? 0}
                  min={field === "fade" || field === "grain" ? 0 : -range}
                  max={range}
                  track={TRACKS[field]}
                  onChange={(next) => update({ [field]: next })}
                />
              );
            })}
            {tab === "Color" && <HslMixer grade={grade} onChange={update} />}
          </>
        )}
      </div>
    </StyleSection>
  );
}
