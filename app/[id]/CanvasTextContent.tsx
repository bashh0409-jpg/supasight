"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  MAX_CANVAS_TEXT_LENGTH,
  applyCanvasTextTypographyUpdate,
  getCanvasTextSegmentCss,
  getCanvasTextSegments,
  getCanvasTextTypography,
  rebaseCanvasTextRuns,
  withCanvasTextRuns,
  type CanvasTextRange,
  type CanvasTextRun,
  type CanvasTextShape,
  type CanvasTextTypographyUpdate,
} from "./canvas-text";
import {
  appendCanvasTextEditorEnd,
  createCanvasTextEditorRange,
  getCanvasTextEditorOffsetAtPoint,
  getCanvasTextEditorSelection,
  readCanvasTextEditor,
  setCanvasTextEditorSelection,
} from "./canvas-text-editor";
import {
  applyCanvasTextStyle,
  getCanvasTextBlockCss,
  getFittedCanvasTextFontSize,
  isCanvasTextAutoHeight,
  loadCanvasTextFonts,
  measureCanvasTextHeight,
  renderCanvasTextRuns,
} from "./canvas-text-layout";

const KEEP_EDITING_SELECTOR =
  "[data-canvas-text-editing], [data-canvas-text-styles], [data-sidebar-flyout]";
const SELECTION_HIGHLIGHT = "canvas-text-selection";
const NO_RUNS: CanvasTextRun[] = [];

type EditorSnapshot = {
  text: string;
  runs: CanvasTextRun[];
  selection: CanvasTextRange;
};

function getStyleKey(shape: CanvasTextShape) {
  const typography = getCanvasTextTypography(shape);
  return JSON.stringify([
    typography,
    shape.runs ?? NO_RUNS,
    shape.width,
    typography.sizeUnit === "fit" ? shape.height : 0,
  ]);
}

function keepsEditing(target: EventTarget | null) {
  return target instanceof Element && target.closest(KEEP_EDITING_SELECTOR) !== null;
}

export default function CanvasTextContent({
  shape,
  isEditing,
  draft,
  draftRuns,
  preview,
  onDraftChange,
  onSelectionChange,
  onHeightChange,
  onCommit,
  placeholder = "Text",
  editorLabel = "Edit canvas text",
  fixedSize = false,
}: {
  shape: CanvasTextShape;
  placeholder?: string;
  editorLabel?: string;
  fixedSize?: boolean;
  isEditing: boolean;
  draft: string;
  draftRuns: CanvasTextRun[];
  preview: {
    update: CanvasTextTypographyUpdate;
    range: CanvasTextRange | null;
  } | null;
  onDraftChange: (value: string, runs: CanvasTextRun[]) => void;
  onSelectionChange: (selection: CanvasTextRange | null) => void;
  onHeightChange: (shapeId: number, height: number) => void;
  onCommit: () => void;
}) {
  const contentRef = useRef<HTMLDivElement & HTMLParagraphElement>(null);
  const callbacksRef = useRef({
    onDraftChange,
    onSelectionChange,
    onHeightChange,
    onCommit,
  });
  const text = isEditing ? draft : shape.text;
  const runs = isEditing ? draftRuns : (shape.runs ?? NO_RUNS);
  const displayShape = useMemo(() => {
    if (!preview) return withCanvasTextRuns({ ...shape, text }, runs);
    const next = applyCanvasTextTypographyUpdate(
      getCanvasTextTypography(shape),
      text.length,
      runs,
      preview.update,
      preview.range,
    );
    return withCanvasTextRuns({ ...shape, ...next.typography, text }, next.runs);
  }, [preview, runs, shape, text]);
  const typography = getCanvasTextTypography(displayShape);
  const displayRuns = displayShape.runs ?? NO_RUNS;
  const hasRuns = displayRuns.length > 0;
  const isFit = typography.sizeUnit === "fit";
  const layoutKey = JSON.stringify([
    typography,
    text,
    runs,
    displayRuns,
    shape.width,
    isFit ? shape.height : 0,
  ]);

  const shapeRef = useRef(shape);
  const displayShapeRef = useRef(displayShape);
  const isPreviewingRef = useRef(preview !== null);
  const editorStateRef = useRef<EditorSnapshot>({
    text,
    runs,
    selection: { start: text.length, end: text.length },
  });
  const renderedKeyRef = useRef<string | null>(null);
  const renderedStateRef = useRef<{
    text: string;
    runs: CanvasTextRun[];
    styleKey: string;
  } | null>(null);
  const styleKey = getStyleKey(displayShape);
  const composingRef = useRef(false);
  const undoRef = useRef<EditorSnapshot[]>([]);
  const redoRef = useRef<EditorSnapshot[]>([]);
  const lastInputRef = useRef({ at: 0, type: "" });
  const editAutoHeightRef = useRef<boolean | null>(null);

  useLayoutEffect(() => {
    callbacksRef.current = {
      onDraftChange,
      onSelectionChange,
      onHeightChange,
      onCommit,
    };
    shapeRef.current = shape;
    displayShapeRef.current = displayShape;
    isPreviewingRef.current = preview !== null;
  });

  useEffect(() => {
    loadCanvasTextFonts(
      getCanvasTextTypography(displayShape),
      text.length,
      displayRuns,
    );
  }, [displayRuns, displayShape, text.length]);

  const showRetainedSelection = useCallback(() => {
    const highlights = typeof CSS !== "undefined" ? CSS.highlights : undefined;
    if (!highlights) return;
    const editor = contentRef.current;
    const { selection } = editorStateRef.current;
    if (
      !editor ||
      document.activeElement === editor ||
      selection.end <= selection.start
    ) {
      highlights.delete(SELECTION_HIGHLIGHT);
      return;
    }
    highlights.set(
      SELECTION_HIGHLIGHT,
      new Highlight(createCanvasTextEditorRange(editor, selection)),
    );
  }, []);

  const renderEditor = useCallback(() => {
    const editor = contentRef.current;
    if (!editor) return;
    const current = editorStateRef.current;
    const shown = isPreviewingRef.current
      ? displayShapeRef.current
      : withCanvasTextRuns(
          { ...shapeRef.current, text: current.text },
          current.runs,
        );
    const currentTypography = getCanvasTextTypography(shown);
    const fontSize =
      currentTypography.sizeUnit === "fit"
        ? getFittedCanvasTextFontSize(shown, current.text)
        : currentTypography.fontSize;
    renderedStateRef.current = {
      text: current.text,
      runs: current.runs,
      styleKey: getStyleKey(shown),
    };
    renderCanvasTextRuns(
      editor,
      currentTypography,
      current.text,
      shown.runs ?? NO_RUNS,
      fontSize,
    );
    appendCanvasTextEditorEnd(editor, current.text);
    if (document.activeElement === editor) {
      setCanvasTextEditorSelection(editor, current.selection);
    }
    showRetainedSelection();
  }, [showRetainedSelection]);

  useLayoutEffect(() => {
    if (!isEditing) {
      renderedKeyRef.current = null;
      return;
    }
    const previous = editorStateRef.current;
    const starting = renderedKeyRef.current === null;
    if (
      starting ||
      previous.text !== text ||
      previous.runs !== runs
    ) {
      undoRef.current = [];
      redoRef.current = [];
    }
    const selection = starting
      ? { start: 0, end: text.length }
      : {
          start: Math.min(previous.selection.start, text.length),
          end: Math.min(previous.selection.end, text.length),
        };
    editorStateRef.current = { text, runs, selection };
    if (composingRef.current) return;
    renderedKeyRef.current = layoutKey;
    const rendered = renderedStateRef.current;
    if (
      !starting &&
      rendered &&
      rendered.text === text &&
      rendered.runs === runs &&
      rendered.styleKey === styleKey
    ) {
      return;
    }
    renderEditor();
  }, [isEditing, layoutKey, renderEditor, styleKey, text, runs]);

  useLayoutEffect(() => {
    const editor = contentRef.current;
    if (!isEditing || !editor) return;
    const box = editor.parentElement;
    editor.focus({ preventScroll: true });
    setCanvasTextEditorSelection(editor, editorStateRef.current.selection);
    callbacksRef.current.onSelectionChange(editorStateRef.current.selection);
    const focusFrame = window.requestAnimationFrame(() => {
      const active = document.activeElement;
      if (active !== editor) {
        if (active && active !== document.body && !active.contains(editor)) return;
        editor.focus({ preventScroll: true });
      }
      setCanvasTextEditorSelection(editor, editorStateRef.current.selection);
    });

    const handleBoxPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || event.target !== box) return;
      event.preventDefault();
      editor.focus({ preventScroll: true });
      const offset = getCanvasTextEditorOffsetAtPoint(
        editor,
        event.clientX,
        event.clientY,
      );
      setCanvasTextEditorSelection(editor, { start: offset, end: offset });
    };

    const rememberSelection = () => {
      if (document.activeElement !== editor || composingRef.current) return;
      CSS.highlights?.delete(SELECTION_HIGHLIGHT);
      const selection = getCanvasTextEditorSelection(editor);
      if (!selection) return;
      const current = editorStateRef.current;
      if (
        current.selection.start === selection.start &&
        current.selection.end === selection.end
      ) {
        return;
      }
      editorStateRef.current = { ...current, selection };
      callbacksRef.current.onSelectionChange(selection);
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (keepsEditing(event.target)) {
        rememberSelection();
        if (!(event.target instanceof Node && box?.contains(event.target))) {
          window.requestAnimationFrame(showRetainedSelection);
        }
        return;
      }
      callbacksRef.current.onCommit();
    };
    const handleFocusIn = (event: FocusEvent) => {
      if (!keepsEditing(event.target)) {
        callbacksRef.current.onCommit();
        return;
      }
      showRetainedSelection();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        document.activeElement !== editor
      ) {
        callbacksRef.current.onCommit();
      }
    };

    const handleBeforeInput = (event: InputEvent) => {
      if (event.inputType.startsWith("format")) {
        event.preventDefault();
        return;
      }
      rememberSelection();
    };

    box?.addEventListener("pointerdown", handleBoxPointerDown);
    editor.addEventListener("beforeinput", handleBeforeInput);
    document.addEventListener("selectionchange", rememberSelection);
    window.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("focusin", handleFocusIn);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      box?.removeEventListener("pointerdown", handleBoxPointerDown);
      editor.removeEventListener("beforeinput", handleBeforeInput);
      document.removeEventListener("selectionchange", rememberSelection);
      window.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("focusin", handleFocusIn);
      window.removeEventListener("keydown", handleKeyDown);
      CSS.highlights?.delete(SELECTION_HIGHLIGHT);
    };
  }, [isEditing, showRetainedSelection]);

  useLayoutEffect(() => {
    if (!isEditing) editAutoHeightRef.current = null;
    else editAutoHeightRef.current ??= isCanvasTextAutoHeight(shapeRef.current);

    const layout = () => {
      const content = contentRef.current;
      const current = shapeRef.current;
      if (!content) return;
      const laidOut = displayShapeRef.current;
      const currentTypography = getCanvasTextTypography(laidOut);
      const runs = laidOut.runs ?? NO_RUNS;

      if (currentTypography.sizeUnit === "fit") {
        const fontSize = getFittedCanvasTextFontSize(laidOut, text);
        const css = getCanvasTextBlockCss(currentTypography, runs.length > 0, fontSize);
        content.style.fontSize = css.fontSize;
        content.style.lineHeight = css.lineHeight;
        content.style.letterSpacing = css.letterSpacing;
        if (runs.length > 0) {
          getCanvasTextSegments(currentTypography, text.length, runs).forEach(
            (segment, index) => {
              const span = content.children[index];
              if (span instanceof HTMLElement) {
                applyCanvasTextStyle(
                  span,
                  getCanvasTextSegmentCss(
                    currentTypography,
                    segment.typography,
                    fontSize,
                  ),
                );
              }
            },
          );
        }
      }

      if (isPreviewingRef.current) return;
      if (fixedSize || !isEditing || currentTypography.sizeUnit === "fit") return;

      const measured = measureCanvasTextHeight(laidOut, text);
      const nextHeight = editAutoHeightRef.current
        ? measured
        : Math.max(current.height, measured);
      callbacksRef.current.onHeightChange(current.id, nextHeight);
    };

    layout();
    document.fonts?.addEventListener("loadingdone", layout);
    return () => document.fonts?.removeEventListener("loadingdone", layout);
  }, [fixedSize, isEditing, layoutKey, text]);

  const style = getCanvasTextBlockCss(typography, hasRuns);

  if (isEditing) {
    const applyEdit = (next: EditorSnapshot) => {
      editorStateRef.current = next;
      renderEditor();
      callbacksRef.current.onDraftChange(next.text, next.runs);
      callbacksRef.current.onSelectionChange(next.selection);
    };

    const commitInput = (nextText: string, caret: number, type: string) => {
      const current = editorStateRef.current;
      const clipped = nextText.slice(0, MAX_CANVAS_TEXT_LENGTH);
      const position = Math.min(caret, clipped.length);
      const selection = { start: position, end: position };
      if (clipped === current.text) {
        applyEdit({ ...current, selection });
        return;
      }
      const now = Date.now();
      const last = lastInputRef.current;
      if (last.type !== type || now - last.at > 800 || undoRef.current.length === 0) {
        undoRef.current.push(current);
      }
      lastInputRef.current = { at: now, type };
      redoRef.current = [];
      const nextRuns = rebaseCanvasTextRuns(
        getCanvasTextTypography(shapeRef.current),
        current.runs,
        current.text,
        clipped,
        position,
      );
      applyEdit({ text: clipped, runs: nextRuns, selection });
    };

    const insertText = (value: string, type: string) => {
      const editor = contentRef.current;
      if (!editor) return;
      const current = editorStateRef.current;
      const selection = getCanvasTextEditorSelection(editor) ?? current.selection;
      editorStateRef.current = { ...current, selection };
      const room =
        MAX_CANVAS_TEXT_LENGTH -
        (current.text.length - (selection.end - selection.start));
      const inserted = value.replace(/\r\n?/g, "\n").slice(0, Math.max(0, room));
      commitInput(
        current.text.slice(0, selection.start) +
          inserted +
          current.text.slice(selection.end),
        selection.start + inserted.length,
        type,
      );
    };

    const syncFromDom = (type: string) => {
      const editor = contentRef.current;
      if (!editor) return;
      const nextText = readCanvasTextEditor(editor);
      const selection = getCanvasTextEditorSelection(editor);
      commitInput(nextText, selection?.end ?? nextText.length, type);
    };

    const restore = (from: EditorSnapshot[], to: EditorSnapshot[]) => {
      const snapshot = from.pop();
      if (!snapshot) return;
      to.push(editorStateRef.current);
      lastInputRef.current = { at: 0, type: "" };
      applyEdit(snapshot);
    };

    return (
      <div
        ref={contentRef}
        data-canvas-text-editor
        data-empty={draft ? undefined : ""}
        role="textbox"
        aria-multiline="true"
        aria-label={editorLabel}
        aria-placeholder={placeholder}
        contentEditable
        suppressContentEditableWarning
        spellCheck={false}
        onInput={(event) => {
          if (composingRef.current) return;
          syncFromDom((event.nativeEvent as InputEvent).inputType ?? "input");
        }}
        onCompositionStart={() => {
          composingRef.current = true;
        }}
        onCompositionEnd={() => {
          composingRef.current = false;
          syncFromDom("composition");
        }}
        onPaste={(event) => {
          event.preventDefault();
          event.stopPropagation();
          insertText(event.clipboardData.getData("text/plain"), "paste");
        }}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onBlur={() => {
          window.requestAnimationFrame(() => {
            if (contentRef.current?.hasAttribute("data-canvas-text-editor")) {
              showRetainedSelection();
            }
          });
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          const key = event.key.toLowerCase();
          const command = event.metaKey || event.ctrlKey;
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            onCommit();
          } else if (fixedSize && command && event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            onCommit();
          } else if (event.key === "Enter") {
            event.preventDefault();
            insertText("\n", "newline");
          } else if (command && key === "z") {
            event.preventDefault();
            if (event.shiftKey) restore(redoRef.current, undoRef.current);
            else restore(undoRef.current, redoRef.current);
          } else if (command && key === "y") {
            event.preventDefault();
            restore(redoRef.current, undoRef.current);
          } else if (command && (key === "b" || key === "i" || key === "u")) {
            event.preventDefault();
          }
        }}
        onPointerDown={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        className="relative block min-h-[1lh] w-full shrink-0 cursor-text whitespace-pre-wrap break-words p-0 outline-none select-text"
        style={style}
      />
    );
  }

  return (
    <p
      ref={contentRef}
      className="m-0 w-full shrink-0 whitespace-pre-wrap break-words"
      style={fixedSize && !shape.text ? { ...style, opacity: style.opacity * 0.4 } : style}
    >
      {hasRuns
        ? getCanvasTextSegments(typography, shape.text.length, displayRuns).map(
            (segment) => (
              <span
                key={segment.start}
                style={getCanvasTextSegmentCss(typography, segment.typography)}
              >
                {shape.text.slice(segment.start, segment.end)}
              </span>
            ),
          )
        : shape.text || placeholder}
    </p>
  );
}
