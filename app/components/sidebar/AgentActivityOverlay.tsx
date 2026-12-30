import { LoaderCircle, Square } from "lucide-react";

type AgentActivityOverlayProps = {
  active: boolean;
  label: string;
  rulersVisible: boolean;
  onStop: () => void;
};

/** Glow and status pill shown over the canvas while the agent is changing it. */
export default function AgentActivityOverlay({
  active,
  label,
  rulersVisible,
  onStop,
}: AgentActivityOverlayProps) {
  return (
    <div
      inert={!active}
      className={`pointer-events-none absolute inset-0 z-[1] transition-opacity duration-500 ease-out motion-reduce:transition-none ${
        active ? "opacity-100" : "opacity-0"
      }`}
    >
      <div
        aria-hidden="true"
        className={`absolute inset-0 shadow-[inset_0_0_0_2px_rgba(14,165,233,0.7),inset_0_0_28px_rgba(14,165,233,0.45),inset_0_0_90px_rgba(14,165,233,0.25)] ${
          active ? "animate-agent-glow motion-reduce:animate-none" : ""
        }`}
      />
      <div
        className={`absolute left-1/2 flex max-w-[30vw] -translate-x-1/2 items-center gap-2 rounded-full bg-[#333] p-1 pl-2.5 text-[11px] font-semibold text-white shadow-lg ${
          rulersVisible ? "top-12" : "top-10"
        } ${active ? "pointer-events-auto" : ""}`}
      >
        <LoaderCircle
          size={12}
          aria-hidden="true"
          className={`shrink-0 text-sky-400 ${
            active ? "animate-spin motion-reduce:animate-none" : ""
          }`}
        />
        <span className="truncate">{label}</span>
        <button
          type="button"
          onClick={onStop}
          className="flex h-6 shrink-0 items-center gap-1.5 rounded-lg bg-white/10 px-2 transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/60"
        >
          <Square size={8} fill="currentColor" aria-hidden="true" />
          Stop
        </button>
      </div>
    </div>
  );
}
