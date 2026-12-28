"use client";

import { ChevronDown } from "lucide-react";

export type SelectOption = {
  value: string | number;
  label: string | number;
};

export default function SelectField({
  label,
  value,
  options,
  onChange,
  disabled = false,
  mixed = false,
  capitalize = true,
  indicator,
  title,
}: {
  indicator?: string;
  title?: string;
  label: string;
  value: string | number;
  options: SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  mixed?: boolean;
  capitalize?: boolean;
}) {
  return (
    <div className="relative h-6 w-full min-w-0">
      {indicator && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 text-[9px] font-semibold uppercase text-white/50"
        >
          {indicator}
        </span>
      )}
      <select
        aria-label={label}
        title={title}
        value={mixed ? "" : value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={`h-full w-full cursor-pointer appearance-none rounded bg-white/10 pr-5 font-semibold text-white outline-none transition-colors duration-200 hover:bg-white/20 focus-visible:bg-white/20 disabled:cursor-default disabled:opacity-50 ${
          indicator ? "pl-5" : "pl-2"
        } ${capitalize ? "capitalize" : ""}`}
      >
        {mixed && (
          <option value="" disabled hidden>
            Mixed
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value} className="bg-[#333]">
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={12}
        aria-hidden="true"
        className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-white"
      />
    </div>
  );
}
