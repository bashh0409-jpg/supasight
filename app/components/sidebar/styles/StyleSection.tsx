import type { ReactNode } from "react";

export default function StyleSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex w-full flex-col items-center gap-2">
      <h2 className="my-2 mb-4 capitalize w-full text-left text-sm font-semibold text-white">
        {title}
      </h2>
      {children}
    </section>
  );
}
