import type { CanvasAutoLayout, CanvasSizing } from "@/lib/canvas-auto-layout";
import type { CanvasCrop, CanvasGrade, CanvasImageFit, CanvasShadow, CanvasStroke } from "@/lib/canvas-appearance";
import type {
  AgentRequest,
  AgentCanvasChange,
  AgentCanvasContext,
  AgentQuestion,
} from "@/lib/ai/types";
import type { CanvasAlignment, CanvasConstraint } from "@/lib/canvas-layout";

export type Attachment = {
  id: string;
  file: File;
  previewUrl: string | null;
  source?: "user" | "selection";
  pending?: boolean;
};

export type MessageAttachment = {
  name: string;
  previewUrl: string | null;
};

export type ConversationMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** When a user message was sent. Messages saved before this existed have none. */
  createdAt?: string;
  request?: AgentRequest;
  /** Shown while a message is being prepared, before it has a request. */
  attachments?: MessageAttachment[];
  checkpointId?: string;
  questions?: AgentQuestion[];
};

export type { AgentCanvasChange, AgentCanvasContext };

export type SidebarSearchResult = {
  key: string;
  parentKey?: string;
  locked?: boolean;
  hidden?: boolean;
  flowIndex?: number;
  category: "Image" | "Video" | "Link" | "Shape" | "Frame" | "Text" | "Drawing" | "Note";
  title: string;
  detail: string;
};

export type LayerDrop = {
  parentKey: string | null;
  // The sibling shown directly below the dropped layers, or null for the bottom.
  beforeKey: string | null;
};

export type LayoutSettings = {
  kind: "frame" | "image" | "shape" | "note" | "drawing";
  strokeWidth?: number;
  shapeFill?: string;
  fillEnabled?: boolean;
  strokeEnabled?: boolean;
  width: number;
  height: number;
  aspectLocked: boolean;
  fill?: string;
};

export type LayoutSettingsUpdate = Partial<
  Pick<LayoutSettings, "width" | "height" | "aspectLocked" | "fill" | "strokeWidth" | "shapeFill" | "fillEnabled" | "strokeEnabled">
>;

export type AppearanceSettings = {
  opacity: number | null;
  radius: number | null;
  corners: (number | null)[];
  isTriangle: boolean;
  canRound: boolean;
  canStroke: boolean;
  stroke: CanvasStroke | null;
  shadow: CanvasShadow | null;
  media: { fit: CanvasImageFit; crop: CanvasCrop; grade: CanvasGrade; ids: string[] } | null;
};

export type PositionSettings = {
  x: number | null;
  y: number | null;
  rotation: number | null;
  constraintX: CanvasConstraint | null;
  constraintY: CanvasConstraint | null;
  flipX: boolean | null;
  flipY: boolean | null;
  canAlign: boolean;
  canConstrain: boolean;
  inAutoLayout?: boolean;
};

export type PositionAction =
  | { type: "align"; alignment: CanvasAlignment }
  | { type: "position"; axis: "x" | "y"; value: number }
  | { type: "rotation"; value: number }
  | { type: "rotateBy"; value: number }
  | { type: "flip"; axis: "x" | "y" }
  | { type: "constraint"; axis: "x" | "y"; value: CanvasConstraint };

export type AutoLayoutSettings = {
  isFrame: boolean;
  layout: CanvasAutoLayout | null;
  isChild: boolean;
  ignoreAutoLayout: boolean;
  sizingX: CanvasSizing;
  sizingY: CanvasSizing;
  sizingOptions: CanvasSizing[];
};

export type AutoLayoutAction =
  | { type: "toggle" }
  | { type: "update"; update: Partial<CanvasAutoLayout> }
  | { type: "sizing"; axis: "x" | "y"; value: CanvasSizing }
  | { type: "ignore"; value: boolean };
