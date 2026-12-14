"use client";

const BARS = [8, 14, 22, 16, 28, 20, 32, 18, 26, 14, 20, 10,];

export function VoiceWave({ active = true }: { active?: boolean }) {
  return (
    <div aria-hidden="true" className="flex h-2 items-center gap-[1px]">
      <style>{`
        @keyframes voice-wave {
          0%, 100% { transform: scaleY(0.3); }
          50% { transform: scaleY(1); }
        }
      `}</style>
      {BARS.map((height, i) => (
        <span
          key={i}
          className="w-[2px] rounded-full bg-[#999] motion-reduce:!animate-none dark:bg-white"
          style={{
            height,
            transform: active ? undefined : "scaleY(0.3)",
            animation: active
              ? `voice-wave 0.9s ease-in-out ${-i * 0.13}s infinite`
              : undefined,
          }}
        />
      ))}
    </div>
  );
}
