import { memo } from "react";
import { FileText, X } from "lucide-react";
import type { AgentAttachment } from "@/lib/ai/types";
import { getUserAttachments } from "./agent-response";
import type { MessageAttachment } from "./types";

type AttachmentPreview = MessageAttachment & { saved?: AgentAttachment };

function getPreview(attachment: AgentAttachment): AttachmentPreview {
  return {
    name: attachment.name,
    previewUrl:
      attachment.kind === "image"
        ? `data:${attachment.mediaType};base64,${attachment.data}`
        : null,
    saved: attachment,
  };
}

// Memoized because saved image previews are large strings.
const MessageAttachments = memo(function MessageAttachments({
  attachments,
  pendingAttachments = [],
  onRemove,
  removeDisabled,
}: {
  attachments?: AgentAttachment[];
  /** Shown until the message has its saved attachments. */
  pendingAttachments?: MessageAttachment[];
  /** The remove buttons only show when this is set. */
  onRemove?: (attachment: AgentAttachment) => void;
  removeDisabled?: boolean;
}) {
  const previews: AttachmentPreview[] = attachments
    ? getUserAttachments(attachments).map(getPreview)
    : pendingAttachments;
  if (previews.length === 0) return null;

  return (
    <ul
      aria-label="Attached files"
      className="mb-1 flex max-w-[85%] flex-wrap justify-end gap-1"
    >
      {previews.map(({ name, previewUrl, saved }, index) => {
        const removeButton = onRemove && saved && (
          <button
            type="button"
            aria-label={`Remove ${name}`}
            disabled={removeDisabled}
            className={`shrink-0 rounded-full p-0.5 text-white transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
              previewUrl
                ? "absolute right-1 top-1 bg-black/60 hover:bg-black/80"
                : "hover:bg-white/10"
            }`}
            onClick={() => onRemove(saved)}
          >
            <X size={12} aria-hidden="true" />
          </button>
        );
        return (
          <li key={index} title={name} className="relative min-w-0 max-w-full">
            {previewUrl ? (
              <>
                {/* Previews are local blob or data URLs, so they can't be optimized. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt={name}
                  className="h-20 w-20 rounded-lg border border-white/10 object-cover"
                />
                {removeButton}
              </>
            ) : (
              <span className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#444] px-2 py-1 text-[10px] font-semibold leading-4 text-white/70">
                <FileText size={12} aria-hidden="true" className="shrink-0" />
                <span className="min-w-0 truncate">{name}</span>
                {removeButton}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
});

export default MessageAttachments;
