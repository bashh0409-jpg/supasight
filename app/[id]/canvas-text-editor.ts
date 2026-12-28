import type { CanvasTextRange } from "./canvas-text";

const END_MARKER = "data-canvas-text-end";
const BLOCK_TAGS = new Set(["DIV", "P", "LI"]);

type EditorPiece = { node: Node; start: number; text: string };

function readEditorPieces(editor: HTMLElement) {
  const pieces: EditorPiece[] = [];
  let text = "";
  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = node.textContent ?? "";
      pieces.push({ node, start: text.length, text: value });
      text += value;
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (node.hasAttribute(END_MARKER)) return;
    if (node.tagName === "BR") {
      // Browsers leave a filler <br> when an editable block is emptied.
      if (!node.nextSibling && (node.parentNode === editor || BLOCK_TAGS.has(node.parentElement?.tagName ?? ""))) {
        return;
      }
      pieces.push({ node, start: text.length, text: "\n" });
      text += "\n";
      return;
    }
    if (node !== editor && BLOCK_TAGS.has(node.tagName) && text && !text.endsWith("\n")) {
      pieces.push({ node, start: text.length, text: "\n" });
      text += "\n";
    }
    node.childNodes.forEach(visit);
  };
  visit(editor);
  return { pieces, text };
}

export function readCanvasTextEditor(editor: HTMLElement) {
  return readEditorPieces(editor).text;
}

export function appendCanvasTextEditorEnd(editor: HTMLElement, text: string) {
  if (text && !text.endsWith("\n")) return;
  const marker = document.createElement("br");
  marker.setAttribute(END_MARKER, "");
  editor.append(marker);
}

function getEditorOffset(editor: HTMLElement, node: Node, offset: number) {
  const { pieces, text } = readEditorPieces(editor);
  const point = document.createRange();
  point.setStart(node, offset);
  point.collapse(true);
  for (const piece of pieces) {
    if (piece.node === node && node.nodeType === Node.TEXT_NODE) {
      return piece.start + offset;
    }
    if (piece.node.nodeType === Node.TEXT_NODE) {
      if (point.comparePoint(piece.node, 0) > 0) return piece.start;
      continue;
    }
    const parent = piece.node.parentNode;
    if (!parent) continue;
    const index = Array.prototype.indexOf.call(parent.childNodes, piece.node);
    if (point.comparePoint(parent, index) >= 0 && !piece.node.contains(node)) {
      return piece.start;
    }
  }
  return text.length;
}

export function getCanvasTextEditorOffsetAtPoint(
  editor: HTMLElement,
  clientX: number,
  clientY: number,
) {
  const bounds = editor.getBoundingClientRect();
  const x = Math.min(Math.max(clientX, bounds.left + 1), bounds.right - 1);
  const y = Math.min(Math.max(clientY, bounds.top + 1), bounds.bottom - 1);
  const position = document.caretPositionFromPoint?.(x, y);
  if (position && editor.contains(position.offsetNode)) {
    return getEditorOffset(editor, position.offsetNode, position.offset);
  }
  const range = document.caretRangeFromPoint?.(x, y);
  if (range && editor.contains(range.startContainer)) {
    return getEditorOffset(editor, range.startContainer, range.startOffset);
  }
  return readCanvasTextEditor(editor).length;
}

export function getCanvasTextEditorSelection(
  editor: HTMLElement,
): CanvasTextRange | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  if (!editor.contains(range.startContainer) || !editor.contains(range.endContainer)) {
    return null;
  }
  return {
    start: getEditorOffset(editor, range.startContainer, range.startOffset),
    end: getEditorOffset(editor, range.endContainer, range.endOffset),
  };
}

function getEditorPoint(editor: HTMLElement, offset: number, preferNext: boolean) {
  const { pieces } = readEditorPieces(editor);
  const texts = pieces.filter((piece) => piece.node.nodeType === Node.TEXT_NODE);
  for (const piece of texts) {
    const end = piece.start + piece.text.length;
    if (offset < end || (offset === end && !preferNext)) {
      return { node: piece.node, offset: Math.max(0, offset - piece.start) };
    }
  }
  const last = texts.at(-1);
  if (last) return { node: last.node, offset: last.text.length };
  return { node: editor as Node, offset: 0 };
}

export function createCanvasTextEditorRange(
  editor: HTMLElement,
  { start, end }: CanvasTextRange,
) {
  const from = getEditorPoint(editor, start, end > start);
  const to = getEditorPoint(editor, end, false);
  const range = document.createRange();
  range.setStart(from.node, from.offset);
  range.setEnd(to.node, to.offset);
  return range;
}

export function setCanvasTextEditorSelection(
  editor: HTMLElement,
  selectionRange: CanvasTextRange,
) {
  const selection = window.getSelection();
  if (!selection) return;
  selection.removeAllRanges();
  selection.addRange(createCanvasTextEditorRange(editor, selectionRange));
}
