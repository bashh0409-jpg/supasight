import type { CSSProperties } from "react";

export default function TypographyPreview({
  style,
  verticalAlign,
}: {
  style: CSSProperties;
  verticalAlign: "top" | "middle" | "bottom";
}) {
  const justifyContent =
    verticalAlign === "top"
      ? "flex-start"
      : verticalAlign === "middle"
        ? "center"
        : "flex-end";

  return (
    <div
      className="flex h-24 w-full flex-col overflow-hidden rounded bg-white px-2 py-1"
      style={{ justifyContent }}
    >
      <span style={style}>Aa Bb Cc</span>
    </div>
  );
}
