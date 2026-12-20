"use client";

import { useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export type ProjectSort =
  | "last_viewed"
  | "last_edited"
  | "alphabetical"
  | "date_created";

const sortOptions: { value: ProjectSort; label: string }[] = [
  { value: "last_viewed", label: "Last viewed" },
  { value: "last_edited", label: "Last edited" },
  { value: "alphabetical", label: "Alphabetically" },
  { value: "date_created", label: "Date created" },
];

export default function ProjectSortMenu({
  value,
}: {
  value: ProjectSort;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectRef = useRef<HTMLSelectElement>(null);
  const selectedLabel =
    sortOptions.find((option) => option.value === value)?.label ??
    "Last viewed";

  function selectSort(nextValue: ProjectSort) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("sort", nextValue);
    router.push(`/projects?${params.toString()}`);
  }

  function openSortMenu() {
    const select = selectRef.current;
    if (!select) return;
    if (typeof select.showPicker === "function") {
      select.showPicker();
    } else {
      select.click();
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openSortMenu}
        className="bg-black rounded-md capitalize h-7 px-2 text-white font-semibold text-xs"
      >
        {selectedLabel}
      </button>
      <select
        ref={selectRef}
        aria-label="Sort projects"
        value={value}
        onChange={(event) => selectSort(event.target.value as ProjectSort)}
        className="sr-only text-[10px] mt-10"
        tabIndex={-1}
      >
        {sortOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </>
  );
}
