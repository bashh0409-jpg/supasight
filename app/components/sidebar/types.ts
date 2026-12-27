import type {
  AgentRequest,
  AgentCanvasChange,
  AgentCanvasContext,
} from "@/lib/ai/types";

export type Attachment = {
  id: string;
  file: File;
  previewUrl: string | null;
};

export type ConversationMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  request?: AgentRequest;
  checkpointId?: string;
};

export type ChangeDecision = "allowed" | "rejected" | "reviewing" | null;
export type { AgentCanvasChange, AgentCanvasContext };

export type SidebarSearchResult = {
  key: string;
  parentKey?: string;
  category: "Image" | "Video" | "Link" | "Shape" | "Frame";
  title: string;
  detail: string;
};

export type LayoutSettings = {
  kind: "frame" | "image";
  width: number;
  height: number;
  aspectLocked: boolean;
  fill?: string;
};

export type LayoutSettingsUpdate = Partial<
  Pick<LayoutSettings, "width" | "height" | "aspectLocked" | "fill">
>;
