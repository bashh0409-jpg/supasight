import { Mic, MicOff, PhoneOff } from "lucide-react";

type CallModeProps = {
  isActive: boolean;
  onEndCall: () => void;
  isMuted?: boolean;
  onToggleMute?: () => void;
};

export default function CallMode({
  isActive,
  onEndCall,
  isMuted = false,
  onToggleMute,
}: CallModeProps) {
  const listening = isActive && !isMuted;

  return (
    <section
      aria-label="Call mode"
      className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#070a10] p-4 shadow-[inset_0_0_42px_rgba(48,85,155,0.28),inset_0_2px_14px_rgba(0,0,0,0.9)]"
    >
      {/* Blue gradient, centred on the mic */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(69,118,199,0.55)_0%,rgba(19,31,53,0.55)_42%,rgba(4,6,11,0.96)_100%)]"
      />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center">
        <div className="flex flex-1 flex-col items-center justify-center gap-5">
          {/* Mic orb */}
          <div className="relative flex h-40 w-40 items-center justify-center">
            {listening && (
              <span
                aria-hidden="true"
                className="absolute h-24 w-24 rounded-full border border-[#8fb6ff]/50 motion-safe:animate-ping motion-safe:[animation-duration:2.4s]"
              />
            )}
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full border border-white/[0.07]"
            />
            <span
              aria-hidden="true"
              className="absolute inset-4 rounded-full border border-white/[0.12]"
            />
            <span
              className={`relative flex h-20 w-20 items-center justify-center rounded-full transition duration-300 ${
                listening
                  ? "bg-white text-[#0b1a3a] shadow-[0_0_48px_rgba(105,160,255,0.65)]"
                  : "bg-white/10 text-white/60"
              }`}
            >
              {isMuted ? (
                <MicOff size={30} aria-hidden="true" />
              ) : (
                <Mic size={30} aria-hidden="true" />
              )}
            </span>
          </div>

          <p role="status" className="text-sm font-medium text-white/70">
            {!isActive
              ? "Ready when you are"
              : isMuted
                ? "You're muted"
                : "Listening"}
          </p>
        </div>

        {isActive && (
          <div className="flex items-center gap-3 rounded-full border border-white/10 bg-black/30 p-2 backdrop-blur-md">
            {onToggleMute && (
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? "Unmute microphone" : "Mute microphone"}
                aria-pressed={isMuted}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  isMuted
                    ? "bg-white text-black"
                    : "bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                {isMuted ? (
                  <MicOff size={18} aria-hidden="true" />
                ) : (
                  <Mic size={18} aria-hidden="true" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onEndCall}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-red-500 px-5 text-sm font-semibold text-white transition hover:bg-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <PhoneOff size={16} aria-hidden="true" />
              End call
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
