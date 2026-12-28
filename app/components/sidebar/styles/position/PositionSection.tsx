"use client";

import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  Angle,
  CaretsToAxisDashedHorizontal,
  CaretsToAxisDashedVertical,
  RotateCw,
} from "lucide-react";
import type { CanvasAlignment, CanvasConstraint } from "@/lib/canvas-layout";
import type { PositionAction, PositionSettings } from "../../types";
import SelectField from "../controls/SelectField";
import StyleField from "../controls/StyleField";
import StyleSection from "../StyleSection";
import PositionNumberField from "./PositionNumberField";

const ALIGNMENTS: {
  alignment: CanvasAlignment;
  label: string;
  Icon: typeof AlignStartVertical;
}[] = [
  { alignment: "left", label: "Align layer left", Icon: AlignStartVertical },
  { alignment: "center", label: "Align horizontal centres", Icon: AlignCenterVertical },
  { alignment: "right", label: "Align layer right", Icon: AlignEndVertical },
  { alignment: "top", label: "Align layer top", Icon: AlignStartHorizontal },
  { alignment: "middle", label: "Align vertical centres", Icon: AlignCenterHorizontal },
  { alignment: "bottom", label: "Align layer bottom", Icon: AlignEndHorizontal },
];

const HORIZONTAL_CONSTRAINTS = [
  { value: "start", label: "Left" },
  { value: "end", label: "Right" },
  { value: "stretch", label: "Left and right" },
  { value: "center", label: "Centre" },
  { value: "scale", label: "Scale" },
];

const VERTICAL_CONSTRAINTS = [
  { value: "start", label: "Top" },
  { value: "end", label: "Bottom" },
  { value: "stretch", label: "Top and bottom" },
  { value: "center", label: "Centre" },
  { value: "scale", label: "Scale" },
];

const BUTTON_CLASS =
  "flex h-6 w-6 flex-none items-center justify-center rounded text-white outline-none transition-colors hover:bg-white/20 focus-visible:bg-white/20 disabled:cursor-default disabled:opacity-50 disabled:hover:bg-white/10";

export default function PositionSection({
  position,
  onAction,
}: {
  position: PositionSettings | null;
  onAction: (action: PositionAction) => void;
}) {
  const disabled = !position;
  const canConstrain = position?.canConstrain ?? false;
  const canMove = !disabled && !position?.inAutoLayout;

  return (
    <StyleSection title="Position">
      <StyleField label="Alignment">
        <div
          role="group"
          aria-label="Alignment"
          className="grid w-full max-w-44 grid-cols-3 gap-1 rounded bg-white/10 p-1"
        >
          {ALIGNMENTS.map(({ alignment, label, Icon }) => (
            <button
              key={alignment}
              type="button"
              aria-label={label}
              title={label}
              disabled={!position?.canAlign}
              onClick={() => onAction({ type: "align", alignment })}
              className="flex h-5 items-center justify-center rounded-xs text-white outline-none transition-colors hover:bg-white/20 focus-visible:bg-white/20 disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent"
            >
              <Icon aria-hidden="true" size={13} />
            </button>
          ))}
        </div>
      </StyleField>

      <StyleField label="Position">
        <div className="flex w-full max-w-44 items-center gap-1">
          <PositionNumberField
            label="X position"
            indicator="x"
            value={position?.x ?? null}
            disabled={disabled}
            readOnly={!canMove}
            onCommit={(value) => onAction({ type: "position", axis: "x", value })}
          />
          <PositionNumberField
            label="Y position"
            indicator="y"
            value={position?.y ?? null}
            disabled={disabled}
            readOnly={!canMove}
            onCommit={(value) => onAction({ type: "position", axis: "y", value })}
          />
        </div>
      </StyleField>

      <StyleField label="Constraints">
        <div className="flex w-full max-w-44 items-center gap-1">
          <SelectField
            label="Horizontal constraint"
            value={position?.constraintX ?? "start"}
            mixed={canConstrain && position?.constraintX === null}
            options={HORIZONTAL_CONSTRAINTS}
            disabled={!canConstrain}
            capitalize={false}
            onChange={(value) =>
              onAction({ type: "constraint", axis: "x", value: value as CanvasConstraint })
            }
          />
          <SelectField
            label="Vertical constraint"
            value={position?.constraintY ?? "start"}
            mixed={canConstrain && position?.constraintY === null}
            options={VERTICAL_CONSTRAINTS}
            disabled={!canConstrain}
            capitalize={false}
            onChange={(value) =>
              onAction({ type: "constraint", axis: "y", value: value as CanvasConstraint })
            }
          />
        </div>
      </StyleField>

      <StyleField label="Rotation">
        <div className="flex w-full max-w-44 items-center gap-1">
          <PositionNumberField
            label="Rotation"
            indicator={<Angle size={10} />}
            suffix="°"
            value={position?.rotation ?? null}
            disabled={disabled}
            onCommit={(value) => onAction({ type: "rotation", value })}
          />
          <button
            type="button"
            aria-label="Rotate 90°"
            title="Rotate 90°"
            disabled={disabled}
            onClick={() => onAction({ type: "rotateBy", value: 90 })}
            className={`${BUTTON_CLASS} bg-white/10`}
          >
            <RotateCw aria-hidden="true" size={12} />
          </button>
          {(
            [
              { axis: "x", label: "Flip horizontal", Icon: CaretsToAxisDashedVertical, flipped: position?.flipX },
              { axis: "y", label: "Flip vertical", Icon: CaretsToAxisDashedHorizontal, flipped: position?.flipY },
            ] as const
          ).map(({ axis, label, Icon, flipped }) => (
            <button
              key={axis}
              type="button"
              aria-label={label}
              title={flipped === null ? `${label} (Mixed)` : label}
              aria-pressed={flipped === null ? "mixed" : (flipped ?? false)}
              disabled={disabled}
              onClick={() => onAction({ type: "flip", axis })}
              className={`${BUTTON_CLASS} ${flipped ? "bg-white/30" : "bg-white/10"}`}
            >
              <Icon aria-hidden="true" size={12} />
            </button>
          ))}
        </div>
      </StyleField>
    </StyleSection>
  );
}
