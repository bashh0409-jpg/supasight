import { useRef, useState } from "react";
import { normalizeCanvasAppearance, type CanvasAppearance } from "@/lib/canvas-appearance";
import { renderCanvasMedia } from "@/lib/canvas-media-render";
import SelectField from "./styles/controls/SelectField";
import StyleField from "./styles/controls/StyleField";
import StyleSection from "./styles/StyleSection";
import type { SidebarSearchResult } from "./types";
import { useSmoothScroll } from "./use-smooth-scroll";

export const EXPORT_SCALES = [".5x", "1x", "1.5x", "2x", "3x", "4x"].map(
  (scale) => ({
    value: scale,
    label: scale,
  }),
);
export const EXPORT_ORGANIZATIONS = [
  { value: "suffix", label: "Suffix" },
  { value: "folder", label: "Folder" },
];
export const EXPORT_COLOR_PROFILES = [
  { value: "srgb", label: "sRGB" },
  { value: "p3", label: "P3" },
];
export const EXPORT_FORMATS = ["png", "jpg", "svg", "mp4", " mov"].map((format) => ({
  value: format,
  label: format.toUpperCase(),
}));

function safeFileName(value: string) {
  return (
    value
      .trim()
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || "export"
  );
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function rasterizeSource(
  source: Blob | string,
  format: "png" | "jpg",
  scale: number,
  edits?: { appearance: CanvasAppearance; box: { width: number; height: number } },
) {
  const sourceUrl =
    typeof source === "string" ? source : URL.createObjectURL(source);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Could not read the selected file."));
      image.src = sourceUrl;
    });

    const edited = edits
      ? renderCanvasMedia(image, { width: image.naturalWidth, height: image.naturalHeight }, edits.box, edits.appearance, scale)
      : null;
    const canvas = document.createElement("canvas");
    canvas.width = edited?.width ?? Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = edited?.height ?? Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot create an export.");

    if (format === "jpg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(edited ?? image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error("Could not create the export.")),
        `image/${format}`,
        0.92,
      );
    });
  } finally {
    if (typeof source !== "string") URL.revokeObjectURL(sourceUrl);
  }
}

export default function ExportPanel({
  layerItems,
  selectedLayerKey,
}: {
  layerItems: SidebarSearchResult[];
  selectedLayerKey: string | null;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  useSmoothScroll(scrollRef);
  const [exportScale, setExportScale] = useState("1x");
  const [exportOrganization, setExportOrganization] = useState("suffix");
  const [exportColorProfile, setExportColorProfile] = useState("srgb");
  const [exportFormat, setExportFormat] = useState<"png" | "jpg" | "svg">("png");
  const [exportFileKey, setExportFileKey] = useState(selectedLayerKey ?? "");
  const [exportStatus, setExportStatus] = useState("");

  const exportFileOptions = [
    {
      value: "",
      label: layerItems.length > 0 ? "Select file" : "No files available",
    },
    ...layerItems.map((item) => ({ value: item.key, label: item.title })),
  ];
  const selectedItem = layerItems.find((item) => item.key === exportFileKey);
  const canExport = Boolean(selectedItem);

  async function handleExport() {
    if (!selectedItem) return;
    setExportStatus("Exporting...");

    try {
      const [kind, id] = selectedItem.key.split(":", 2);
      let element: Element | null = null;

      if (kind === "shape") {
        element = Array.from(
          document.querySelectorAll<HTMLElement>("[data-canvas-shape-id]"),
        ).find((candidate) => candidate.dataset.canvasShapeId === id) ?? null;
      } else if (kind === "image") {
        element = Array.from(
          document.querySelectorAll<HTMLElement>("[data-canvas-image-id]"),
        ).find((candidate) => candidate.dataset.canvasImageId === id) ?? null;
      }

      if (!element) throw new Error("The selected item is no longer available.");

      const scale = Number.parseFloat(exportScale);
      const baseName = safeFileName(selectedItem.title);
      const suffix = exportOrganization === "suffix" ? `@${exportScale}` : "";
      const fileName = `${baseName}${suffix}.${exportFormat}`;

      if (kind === "shape") {
        const svg = element.querySelector("svg");
        if (!svg) throw new Error("Shapes and cards cannot be exported as this format.");

        const clone = svg.cloneNode(true) as SVGSVGElement;
        clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        clone.querySelector("[data-canvas-drawing-hit]")?.remove();
        const viewBox = svg.viewBox.baseVal;
        clone.setAttribute("width", String((viewBox?.width || 120) * scale));
        clone.setAttribute("height", String((viewBox?.height || 120) * scale));
        clone.setAttribute("color", getComputedStyle(svg).color);
        const svgBlob = new Blob(
          [new XMLSerializer().serializeToString(clone)],
          { type: "image/svg+xml;charset=utf-8" },
        );
        const blob =
          exportFormat === "svg"
            ? svgBlob
            : await rasterizeSource(svgBlob, exportFormat, 1);
        triggerDownload(blob, fileName);
      } else {
        const image = element.querySelector("img");
        if (!image?.currentSrc && !image?.src) {
          throw new Error("This item does not have an exportable image source.");
        }
        const response = await fetch(image.currentSrc || image.src);
        if (!response.ok) throw new Error("Could not load the selected image.");
        const source = await response.blob();
        const style = element.querySelector<HTMLElement>("[data-canvas-media-style]")?.dataset.canvasMediaStyle;
        const appearance = style ? normalizeCanvasAppearance(JSON.parse(style)) : undefined;
        const host = element as HTMLElement;
        const edits = appearance && host.offsetWidth > 0 && host.offsetHeight > 0
          ? { appearance, box: { width: host.offsetWidth, height: host.offsetHeight } }
          : undefined;
        if (edits && exportFormat === "svg") {
          const png = await rasterizeSource(source, "png", scale, edits);
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error("Could not create the export."));
            reader.readAsDataURL(png);
          });
          triggerDownload(
            new Blob(
              [`<svg xmlns="http://www.w3.org/2000/svg" width="${edits.box.width * scale}" height="${edits.box.height * scale}"><image width="100%" height="100%" href="${dataUrl}"/></svg>`],
              { type: "image/svg+xml;charset=utf-8" },
            ),
            fileName,
          );
          setExportStatus(`Exported ${exportFormat.toUpperCase()}`);
          return;
        }
        const blob =
          exportFormat === "svg"
            ? source.type === "image/svg+xml"
              ? source
              : new Blob(
                  [
                    `<svg xmlns="http://www.w3.org/2000/svg" width="${image.naturalWidth * scale}" height="${image.naturalHeight * scale}"><image width="100%" height="100%" href="${image.currentSrc || image.src}"/></svg>`,
                  ],
                  { type: "image/svg+xml;charset=utf-8" },
                )
            : await rasterizeSource(source, exportFormat, scale, edits);
        triggerDownload(blob, fileName);
      }

      setExportStatus(`Exported ${exportFormat.toUpperCase()}`);
    } catch (error) {
      setExportStatus(
        error instanceof Error ? error.message : "Could not export this item.",
      );
    }
  }

  return (
    <div
      ref={scrollRef}
      className="flex flex-1 flex-col overflow-y-auto px-2 py-1 text-[10px] font-semibold"
    >
      <StyleSection title="">
        <StyleField label="Select file">
          <div className="w-34">
            <SelectField
              label="Select file"
              value={exportFileKey}
              options={exportFileOptions}
              onChange={(value) => {
                setExportFileKey(value);
                setExportStatus("");
              }}
              disabled={layerItems.length === 0}
            />
          </div>
        </StyleField>
        <div className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-2">
          <div className="flex w-34 flex-col gap-2">
            <span className="pt-1 text-[10px] font-semibold text-white/60">
              Configure
            </span>
          </div>
          <div className="grid min-w-0 grid-cols-2 gap-2">
            <SelectField
              label="Export organization"
              value={exportOrganization}
              options={EXPORT_ORGANIZATIONS}
              onChange={(value) => {
                setExportOrganization(value);
                setExportStatus("");
              }}
            />
            <SelectField
              label="Export scale"
              value={exportScale}
              options={EXPORT_SCALES}
              onChange={(value) => {
                setExportScale(value);
                setExportStatus("");
              }}
            />
            <SelectField
              label="Export color profile"
              value={exportColorProfile}
              options={EXPORT_COLOR_PROFILES}
              onChange={setExportColorProfile}
            />
            <SelectField
              label="Export format"
              value={exportFormat}
              options={EXPORT_FORMATS}
              onChange={(value) => {
                setExportFormat(value as "png" | "jpg" | "svg");
                setExportStatus("");
              }}
            />
          </div>
        </div>
        <button
          type="button"
          disabled={!canExport}
          onClick={() => void handleExport()}
          className="h-7 w-full rounded bg-white/10 font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/60 disabled:cursor-default disabled:opacity-40"
        >
          Export
        </button>
        {exportStatus && (
          <p
            role="status"
            className={`w-full text-left text-[10px] ${
              exportStatus.startsWith("Exported")
                ? "text-emerald-300"
                : "text-white/60"
            }`}
          >
            {exportStatus}
          </p>
        )}
      </StyleSection>
    </div>
  );
}
