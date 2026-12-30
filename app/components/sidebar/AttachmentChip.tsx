import { X } from "lucide-react";

export default function AttachmentChip({
  name,
  previewUrl,
  onRemove,
  removeDisabled = false,
}: {
  name: string;
  previewUrl: string | null;
  /** The remove button only shows when this is set. */
  onRemove?: () => void;
  removeDisabled?: boolean;
}) {
  return (
    <div className="inline-flex max-w-[130px] shrink-0 items-center gap-1 overflow-hidden rounded border border-dashed border-white/10 bg-[#444] px-0.5 py-0.5 font-mono text-[10px] font-semibold leading-4 text-white/70 transition-colors hover:bg-white/10 hover:text-white">
      {previewUrl ? (
        <span
          aria-hidden="true"
          className="h-4 w-4 shrink-0 rounded bg-cover bg-center"
          style={{ backgroundImage: `url("${previewUrl}")` }}
        />
      ) : (
        <span className="h-3 w-3 shrink-0 rounded-[2px] bg-white" />
      )}
      <span className="min-w-0 flex-1 truncate" title={name}>
        {name}
      </span>
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove ${name}`}
          disabled={removeDisabled}
          className="shrink-0 rounded-xs p-0.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
          onClick={onRemove}
        >
          <X size={12} />
        </button>
      )}
    </div>
  );
}
