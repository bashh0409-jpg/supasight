"use client";

import { useMemo, type ComponentProps } from "react";
import { CANVAS_NOTE_TEXT_COLOR, type CanvasNoteShape } from "@/lib/canvas-drawing";
import CanvasTextContent from "./CanvasTextContent";
import { getCanvasNotePadding, getCanvasNoteTextShape } from "./canvas-note";

const keepHeight = () => {};

export default function CanvasNoteContent({
  note,
  ...editor
}: Omit<ComponentProps<typeof CanvasTextContent>, "shape" | "onHeightChange"> & {
  note: CanvasNoteShape;
}) {
  const shape = useMemo(() => getCanvasNoteTextShape(note), [note]);
  const verticalAlign = editor.preview?.update.verticalAlign ?? shape.verticalAlign;

  return (
    <div
      className={`box-border flex h-full w-full flex-col rounded-[inherit] ${editor.isEditing ? "overflow-y-auto overflow-x-hidden" : "overflow-hidden"}`}
      style={{
        padding: getCanvasNotePadding(note),
        color: CANVAS_NOTE_TEXT_COLOR,
        justifyContent:
          verticalAlign === "middle"
            ? "safe center"
            : verticalAlign === "bottom"
              ? "safe flex-end"
              : "flex-start",
      }}
    >
      <CanvasTextContent
        {...editor}
        shape={shape}
        onHeightChange={keepHeight}
        placeholder="Write a note"
        editorLabel="Edit note"
        fixedSize
      />
    </div>
  );
}
