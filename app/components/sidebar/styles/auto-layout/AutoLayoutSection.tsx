"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  Scan,
  SquarePaddingHorizontal,
  SquarePaddingVertical,
  WrapText,
} from "lucide-react";
import {
  CANVAS_AUTO_LAYOUT_ALIGNS,
  type CanvasAutoLayout,
  type CanvasAutoLayoutAlign,
  type CanvasAutoLayoutDirection,
  type CanvasPaddingSide,
  type CanvasSizing,
} from "@/lib/canvas-auto-layout";
import type { AutoLayoutAction, AutoLayoutSettings } from "../../types";
import SegmentedControl from "../controls/SegmentedControl";
import SelectField from "../controls/SelectField";
import StyleField from "../controls/StyleField";
import StyleSection from "../StyleSection";
import SpacingField from "./SpacingField";

const DIRECTIONS = [
  { value: "horizontal", label: "Horizontal direction", Icon: ArrowRight },
  { value: "vertical", label: "Vertical direction", Icon: ArrowDown },
  { value: "wrap", label: "Wrap text", Icon: WrapText },
] as const;

const SIZING_LABELS: Record<CanvasSizing, string> = {
  fixed: "Fixed",
  hug: "Hug",
  fill: "Fill",
};

const SIZING_TITLES: Record<CanvasSizing, string> = {
  fixed: "Fixed",
  hug: "Hug contents",
  fill: "Fill container",
};

const ALIGN_X_LABELS: Record<CanvasAutoLayoutAlign, string> = {
  start: "left",
  center: "centre",
  end: "right",
};
const ALIGN_Y_LABELS: Record<CanvasAutoLayoutAlign, string> = {
  start: "top",
  center: "middle",
  end: "bottom",
};

const PADDING_SIDES: { side: CanvasPaddingSide; label: string; indicator: string }[] = [
  { side: "paddingTop", label: "Top padding", indicator: "t" },
  { side: "paddingRight", label: "Right padding", indicator: "r" },
  { side: "paddingBottom", label: "Bottom padding", indicator: "b" },
  { side: "paddingLeft", label: "Left padding", indicator: "l" },
];

const ICON_BUTTON =
  "flex h-6 w-6 flex-none items-center justify-center rounded text-white outline-none transition-colors hover:bg-white/20 focus-visible:bg-white/20";

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-4 w-7 flex-none rounded-full outline-none transition-colors focus-visible:ring-1 focus-visible:ring-white/60 ${
        checked ? "bg-sky-500" : "bg-white/20"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute left-0.5 top-0.5 h-3 w-3 rounded-full bg-white transition-transform duration-200 ${
          checked ? "translate-x-3" : ""
        }`}
      />
    </button>
  );
}

const ALIGN_BARS = [12, 6, 9];

function AlignmentPreview({
  direction,
  alignX,
  alignY,
}: {
  direction: CanvasAutoLayoutDirection;
  alignX: CanvasAutoLayoutAlign;
  alignY: CanvasAutoLayoutAlign;
}) {
  const horizontal = direction === "horizontal";
  const cross = horizontal ? alignY : alignX;
  return (
    <svg aria-hidden="true" width="9" height="9" viewBox="0 0 12 12" fill="currentColor">
      {ALIGN_BARS.map((length, index) => {
        const along = 1 + index * 4;
        const across =
          cross === "start" ? 0 : cross === "center" ? (12 - length) / 2 : 12 - length;
        return horizontal ? (
          <rect key={length} x={along} y={across} width={2} height={length} rx={0.5} />
        ) : (
          <rect key={length} x={across} y={along} width={length} height={2} rx={0.5} />
        );
      })}
    </svg>
  );
}

function pair(a: number, b: number) {
  return a === b ? a : null;
}

export default function AutoLayoutSection({
  settings,
  onAction,
}: {
  settings: AutoLayoutSettings;
  onAction: (action: AutoLayoutAction) => void;
}) {
  const [individualPadding, setIndividualPadding] = useState(false);
  const layout = settings.layout;
  const update = (next: Partial<CanvasAutoLayout>) =>
    onAction({ type: "update", update: next });
  const sizingOptions = settings.sizingOptions.map((value) => ({
    value,
    label: SIZING_LABELS[value],
  }));

  return (
    <StyleSection title="Auto layout">
      {settings.isFrame && (
        <StyleField label="Enabled">
          <div className="flex w-full max-w-44 items-center justify-between">
            <Toggle
              label="Auto layout"
              checked={layout !== null}
              onChange={() => onAction({ type: "toggle" })}
            />
            <span className="text-white/40">Shift + A</span>
          </div>
        </StyleField>
      )}

      {layout && (
        <>
          <StyleField label="Direction">
            <div className="w-full max-w-44 [&>div]:max-w-none">
              <SegmentedControl<(typeof DIRECTIONS)[number]["value"]>
                label="Direction"
                value={layout.wrap ? "wrap" : layout.direction}
                options={DIRECTIONS}
                onChange={(value) =>
                  update(
                    value === "wrap"
                      ? { direction: "horizontal", wrap: true }
                      : { direction: value, wrap: false },
                  )
                }
              />
            </div>
          </StyleField>

          <StyleField label="Align">
            <div
              role="group"
              aria-label="Auto layout alignment"
              className="grid w-full max-w-44 grid-cols-3 gap-0.5 rounded bg-white/10 p-1"
            >
              {CANVAS_AUTO_LAYOUT_ALIGNS.flatMap((alignY) =>
                CANVAS_AUTO_LAYOUT_ALIGNS.map((alignX) => {
                  const active = layout.alignX === alignX && layout.alignY === alignY;
                  const label = `Align children ${ALIGN_Y_LABELS[alignY]} ${ALIGN_X_LABELS[alignX]}`;
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-label={label}
                      title={label}
                      aria-pressed={active}
                      onClick={() => update({ alignX, alignY })}
                      className={`group flex h-5 items-center justify-center rounded-xs outline-none transition-colors focus-visible:bg-white/20 ${
                        active ? "bg-white/25 text-white" : "text-white/45 hover:bg-white/10 hover:text-white/90"
                      }`}
                    >
                      {!active && (
                        <span
                          aria-hidden="true"
                          className="h-1 w-1 rounded-full bg-current group-hover:hidden group-focus-visible:hidden"
                        />
                      )}
                      <span
                        className={
                          active ? "flex" : "hidden group-hover:flex group-focus-visible:flex"
                        }
                      >
                        <AlignmentPreview
                          direction={layout.direction}
                          alignX={alignX}
                          alignY={alignY}
                        />
                      </span>
                    </button>
                  );
                }),
              )}
            </div>
          </StyleField>

          <StyleField label="Gap">
            <div className="w-full max-w-44">
              <SpacingField
                label="Gap"
                indicator="g"
                value={layout.gap}
                onChange={(gap) => update({ gap })}
              />
            </div>
          </StyleField>

          <StyleField label="Padding">
            <div className="flex w-full max-w-44 items-start gap-1">
              <div className="grid min-w-0 flex-1 grid-cols-2 gap-1">
                {individualPadding ? (
                  PADDING_SIDES.map(({ side, label, indicator }) => (
                    <SpacingField
                      key={side}
                      label={label}
                      indicator={indicator}
                      value={layout[side]}
                      onChange={(value) => update({ [side]: value })}
                    />
                  ))
                ) : (
                  <>
                    <SpacingField
                      label="Horizontal padding"
                      indicator={<SquarePaddingHorizontal size={10} />}
                      value={pair(layout.paddingLeft, layout.paddingRight)}
                      onChange={(value) =>
                        update({ paddingLeft: value, paddingRight: value })
                      }
                    />
                    <SpacingField
                      label="Vertical padding"
                      indicator={<SquarePaddingVertical size={10} />}
                      value={pair(layout.paddingTop, layout.paddingBottom)}
                      onChange={(value) =>
                        update({ paddingTop: value, paddingBottom: value })
                      }
                    />
                  </>
                )}
              </div>
              <button
                type="button"
                aria-label="Individual padding"
                title="Individual padding"
                aria-pressed={individualPadding}
                onClick={() => setIndividualPadding((open) => !open)}
                className={`${ICON_BUTTON} ${individualPadding ? "bg-white/30" : "bg-white/10"}`}
              >
                <Scan aria-hidden="true" size={12} />
              </button>
            </div>
          </StyleField>
        </>
      )}

      {settings.isChild && (
        <StyleField label="Ignore auto layout">
          <div className="flex w-full max-w-44 items-center">
            <Toggle
              label="Ignore auto layout"
              checked={settings.ignoreAutoLayout}
              onChange={(value) => onAction({ type: "ignore", value })}
            />
          </div>
        </StyleField>
      )}

      {settings.sizingOptions.length > 1 && (
        <StyleField label="Resizing">
          <div className="flex w-full max-w-44 items-center gap-1">
            <SelectField
              label="Width resizing"
              title={`Width: ${SIZING_TITLES[settings.sizingX]}`}
              indicator="w"
              value={settings.sizingX}
              options={sizingOptions}
              capitalize={false}
              onChange={(value) =>
                onAction({ type: "sizing", axis: "x", value: value as CanvasSizing })
              }
            />
            <SelectField
              label="Height resizing"
              title={`Height: ${SIZING_TITLES[settings.sizingY]}`}
              indicator="h"
              value={settings.sizingY}
              options={sizingOptions}
              capitalize={false}
              onChange={(value) =>
                onAction({ type: "sizing", axis: "y", value: value as CanvasSizing })
              }
            />
          </div>
        </StyleField>
      )}
    </StyleSection>
  );
}
