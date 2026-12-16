import type { ReactNode } from "react";

export default function StyleField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex w-full items-center justify-between gap-2">
      <span>{label}</span>
      {children}
    </div>
  );
}
