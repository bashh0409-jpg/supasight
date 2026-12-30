"use client";

export default function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-4 w-7 flex-none rounded-full outline-none transition-colors focus-visible:ring-1 focus-visible:ring-white/60 ${
        checked ? "bg-sky-500" : "bg-white/20"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute left-0.5 top-0.5 h-3 w-3 rounded-full bg-white transition-transform duration-200 ${
          checked ? "translate-x-3" : ""
        }`}
      />
    </button>
  );
}
