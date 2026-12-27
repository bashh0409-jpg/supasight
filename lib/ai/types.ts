export type AgentCanvasItemContext = {
  key: string;
  name: string;
  kind: "image" | "video" | "frame" | "shape" | "link";
  x: number;
  y: number;
  width: number;
  height: number;
  fill?: string;
  editable: boolean;
};

export type AgentCanvasContext = {
  scope: "selection" | "canvas";
  selectedKey: string | null;
  items: AgentCanvasItemContext[];
};

export type AgentCanvasChange = {
  targetKey: string;
  targetName: string;
  rationale: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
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
};
