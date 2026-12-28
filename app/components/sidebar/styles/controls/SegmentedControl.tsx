"use client";

import type { ComponentType } from "react";

export default function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  mixed = false,
}: {
  label: string;
  value: T;
  mixed?: boolean;
  options: readonly {
    value: T;
    label: string;
    Icon: ComponentType<{ size?: number }>;
  }[];
  onChange: (value: T) => void;
}) {
  const activeIndex = mixed
    ? -1
    : options.findIndex((option) => option.value === value);

  return (
    <div
      role="group"
      aria-label={label}
      className="relative flex w-full max-w-34 rounded bg-white/10 p-1"
    >
      <span
        aria-hidden="true"
        className="absolute bottom-1 left-1 top-1 rounded-xs bg-white/20 transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{
          display: activeIndex < 0 ? "none" : undefined,
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />
      {options.map(({ value: optionValue, label: optionLabel, Icon }) => (
        <button
          key={optionValue}
          type="button"
          aria-label={optionLabel}
          aria-pressed={!mixed && value === optionValue}
          onClick={() => onChange(optionValue)}
          className="relative flex h-5 flex-1 items-center justify-center rounded-xs text-white outline-none focus-visible:bg-white/20"
        >
          <Icon size={14} />
        </button>
      ))}
    </div>
  );
}
