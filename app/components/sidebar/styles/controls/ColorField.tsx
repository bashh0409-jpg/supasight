"use client";

import { useRef } from "react";

export default function ColorField({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) inputRef.current?.click();
        }}
        className="flex h-6 w-34 items-center gap-1 rounded bg-white/10 p-1 font-semibold uppercase text-white outline-none transition-colors duration-200 hover:bg-white/20 disabled:cursor-default disabled:opacity-50"
      >
        <span
          className="aspect-square h-full rounded-xs"
          style={{ backgroundColor: value }}
        />
        <span className="truncate">{value}</span>
      </button>
      <input
        ref={inputRef}
        type="color"
        aria-label={label}
        tabIndex={-1}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="sr-only"
      />
    </>
  );
}
