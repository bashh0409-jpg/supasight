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
}: {
  label: string;
  value: string | number;
  options: SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="relative h-6 w-full min-w-0">
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="h-full w-full cursor-pointer appearance-none rounded bg-white/10 pl-2 pr-5 font-semibold capitalize text-white outline-none transition-colors duration-200 hover:bg-white/20 focus-visible:bg-white/20 disabled:cursor-default disabled:opacity-50"
      >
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
