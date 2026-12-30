import type { AiEffort } from "./models";
export type AgentTypography = {
  fontFamily?: string;
  fontWeight?: number;
  fontSize?: number;
  color?: string;
  textAlign?: "left" | "center" | "right" | "justify";
  verticalAlign?: "top" | "middle" | "bottom";
  textCase?: "none" | "uppercase" | "lowercase" | "capitalize";
  // Multiples of the font size.
  lineHeight?: number;
  letterSpacing?: number;
  decoration?: string;
};

export type AgentAutoLayout = {
  direction?: "horizontal" | "vertical";
  wrap?: boolean;
  gap?: number;
  padding?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  alignX?: "start" | "center" | "end";
  alignY?: "start" | "center" | "end";
};

export type AgentSizing = "fixed" | "hug" | "fill";

export type AgentShapeKind = "Triangle" | "Square" | "Circle" | "Line";
export type AgentDrawingPath = "open" | "closed" | "curve";
export type AgentDrawingPoint = [number, number];

export type AgentCrop = {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
};

export type AgentGrade = {
  [field: string]:
    | number
    | Partial<Record<"luma" | "red" | "green" | "blue", [number, number][]>>
    | undefined;
};

export type AgentVideoEdit = {
  start?: number;
  end?: number | null;
  speed?: number;
  volume?: number;
};

export type AgentQuestionOption = {
  id: string;
  label: string;
  recommended?: boolean;
};

export type AgentQuestion = {
  id: string;
  prompt: string;
  options: AgentQuestionOption[];
  multiple?: boolean;
};

export type AgentCanvasItemContext = {
  key: string;
  name: string;
  kind: "image" | "video" | "frame" | "shape" | "link" | "text";
  x: number;
  y: number;
  width: number;
  height: number;
  fill?: string;
  editable: boolean;
  // The selected frame stays put but can still be restyled.
  styleEditable?: boolean;
  parentKey?: string;
  text?: string;
  typography?: AgentTypography;
  autoLayout?: AgentAutoLayout;
  crop?: AgentCrop;
  grade?: AgentGrade;
  video?: AgentVideoEdit;
  duration?: number;
};

export type AgentCanvasContext = {
  scope: "selection" | "canvas";
  selectedKey: string | null;
  items: AgentCanvasItemContext[];
  canCreate?: boolean;
};

export type AgentCanvasChange = {
  targetKey: string;
  targetName: string;
  rationale: string;
  create?: "text" | "frame" | "shape" | "drawing";
  name?: string;
  parentKey?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
  shape?: AgentShapeKind;
  points?: AgentDrawingPoint[];
  path?: AgentDrawingPath;
  color?: string;
  strokeWidth?: number;
  noFill?: boolean;
  text?: string;
  typography?: AgentTypography;
  autoLayout?: AgentAutoLayout | null;
  sizingX?: AgentSizing;
  sizingY?: AgentSizing;
  crop?: AgentCrop | null;
  grade?: AgentGrade | null;
  video?: AgentVideoEdit | null;
};

export type AgentAttachment =
  | {
      kind: "image";
      name: string;
      mediaType: string;
      data: string;
    }
  | {
      kind: "text";
      name: string;
      mediaType: string;
      text: string;
    };

export type AgentConversationTurn = {
  role: "user" | "assistant";
  content: string;
};

export type AgentRequest = {
  modelId: string;
  /** Omitted for Auto, which uses each model's default. */
  effort?: AiEffort;
  projectId: string | null;
  prompt: string;
  history: AgentConversationTurn[];
  context: AgentCanvasContext;
  attachments: AgentAttachment[];
};

export type AgentResponse = {
  message: string;
  changes: AgentCanvasChange[];
  generatedImages?: AgentGeneratedImage[];
  questions?: AgentQuestion[];
};

export type AgentGeneratedImage = {
  sourceKey: string;
  fileName: string;
  mediaType: string;
  data: string;
};

export type AgentToolAction = {
  type: "remove_background";
  targetKey: string;
};

export type AgentProposalChange = Omit<AgentCanvasChange, "targetName">;

export type AgentModelResult = {
  message: string;
  changes: AgentProposalChange[];
  actions: AgentToolAction[];
  questions?: AgentQuestion[];
};
