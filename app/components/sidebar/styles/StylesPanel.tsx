"use client";

import { useRef, useState } from "react";
import { useSmoothScroll } from "../use-smooth-scroll";
import TypographySection from "./typography/TypographySection";
import LayoutPanel from "../LayoutPanel";
import PositionSection from "./position/PositionSection";
import AutoLayoutSection from "./auto-layout/AutoLayoutSection";
import AppearanceSection from "./appearance/AppearanceSection";
import { ImageSection } from "./media/MediaSections";
import ColorGradingSection from "./media/ColorGradingSection";
import type { CanvasAppearanceUpdate } from "@/lib/canvas-appearance";
import type {
  AppearanceSettings,
  AutoLayoutAction,
  AutoLayoutSettings,
  LayoutSettings,
  LayoutSettingsUpdate,
  PositionAction,
  PositionSettings,
} from "../types";
import type {
  CanvasTextDecorations,
  CanvasTextRunField,
  CanvasTextTypography,
  CanvasTextTypographyUpdate,
} from "@/lib/canvas-text";

export default function StylesPanel({
  selectedLayout,
  selectedTypography,
  mixedTypography,
  sharedDecorations,
  selectedLayerKey,
  canvasColors,
  onUpdateLayout,
  onCommitLayout,
  onUpdateTypography,
  onPreviewTypography,
  selectedPosition,
  onPositionAction,
  selectedAutoLayout,
  onAutoLayoutAction,
  selectedAppearance,
  onUpdateAppearance,
  loadCanvasMedia,
  isLocked = false,
  onUnlock,
}: {
  selectedAppearance: AppearanceSettings | null;
  onUpdateAppearance: (update: CanvasAppearanceUpdate) => void;
  loadCanvasMedia?: (id: string) => Promise<Blob>;
  isLocked?: boolean;
  onUnlock?: () => void;
  selectedAutoLayout: AutoLayoutSettings | null;
  onAutoLayoutAction: (action: AutoLayoutAction) => void;
  selectedPosition: PositionSettings | null;
  onPositionAction: (action: PositionAction) => void;
  selectedLayout: LayoutSettings | null;
  selectedTypography: CanvasTextTypography | null;
  mixedTypography?: CanvasTextRunField[];
  sharedDecorations?: CanvasTextDecorations;
  selectedLayerKey: string | null;
  canvasColors: string[];
  onUpdateLayout: (update: LayoutSettingsUpdate) => void;
  onCommitLayout: () => void;
  onUpdateTypography: (update: CanvasTextTypographyUpdate) => void;
  onPreviewTypography?: (update: CanvasTextTypographyUpdate | null) => void;
}) {
  const [isScrolled, setIsScrolled] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  useSmoothScroll(scrollRef);

  return (
    <div
      data-canvas-text-styles
      className="relative flex min-h-0 flex-1 flex-col"
    >
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto px-3 py-2 text-[10px] font-semibold"
        onScroll={(event) => setIsScrolled(event.currentTarget.scrollTop > 0)}
      >
        {isLocked && (
          <div className="mb-3 flex items-center gap-1 hidden rounded bg-white/10 px-2 py-1.5 text-white/80">

            <svg
              width="5%"
              height="5%"
              viewBox="0 0 24 24"
              fill="none"
            
              className="shrink-0"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M17 10V8C17 5.23858 14.7614 3 12 3C9.23858 3 7 5.23858 7 8V10M12 14.5V16.5M8.8 21H15.2C16.8802 21 17.7202 21 18.362 20.673C18.9265 20.3854 19.3854 19.9265 19.673 19.362C20 18.7202 20 17.8802 20 16.2V14.8C20 13.1198 20 12.2798 19.673 11.638C19.3854 11.0735 18.9265 10.6146 18.362 10.327C17.7202 10 16.8802 10 15.2 10H8.8C7.11984 10 6.27976 10 5.63803 10.327C5.07354 10.6146 4.6146 11.0735 4.32698 11.638C4 12.2798 4 13.1198 4 14.8V16.2C4 17.8802 4 18.7202 4.32698 19.362C4.6146 19.9265 5.07354 20.3854 5.63803 20.673C6.27976 21 7.11984 21 8.8 21Z"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            <span className="min-w-0 flex-1">Unlock this layer first before making changes.</span>

          </div>
        )}
        <fieldset
          disabled={isLocked}
          inert={isLocked}
          className={`m-0 flex min-w-0 flex-col gap-4 border-0 p-0 ${isLocked ? "opacity-50" : ""}`}
        >
          <TypographySection
            key={selectedTypography ? selectedLayerKey : "no-text"}
            canvasColors={canvasColors}
            typography={selectedTypography}
            mixed={mixedTypography}
            sharedDecorations={sharedDecorations}
            onUpdateTypography={onUpdateTypography}
            onPreviewTypography={onPreviewTypography}
          />
          <PositionSection
            key={`position-${selectedPosition ? selectedLayerKey : "none"}`}
            position={selectedPosition}
            onAction={onPositionAction}
          />
          <LayoutPanel
            selectedLayout={selectedLayout}
            canvasColors={canvasColors}
            onUpdateLayout={onUpdateLayout}
            onCommitLayout={onCommitLayout}
          />
          {selectedAppearance && (
            <AppearanceSection
              key={`appearance-${selectedLayerKey}`}
              settings={selectedAppearance}
              canvasColors={canvasColors}
              onUpdate={onUpdateAppearance}
            />
          )}
          {selectedAppearance?.media && (
            <>
              <ImageSection
                key={`image-${selectedLayerKey}`}
                media={selectedAppearance.media}
                onUpdate={onUpdateAppearance}
              />
              <ColorGradingSection
                key={`grade-${selectedLayerKey}`}
                media={selectedAppearance.media}
                loadMedia={loadCanvasMedia}
                onUpdate={onUpdateAppearance}
              />
            </>
          )}
          {selectedAutoLayout && (
            <AutoLayoutSection
              key={`auto-layout-${selectedLayerKey}`}
              settings={selectedAutoLayout}
              onAction={onAutoLayoutAction}
            />
          )}
        </fieldset>
      </div>
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 z-10 h-12 bg-gradient-to-b from-[#333] via-[#333]/60 to-transparent backdrop-blur-md [mask-image:linear-gradient(to_bottom,black_40%,transparent)] [-webkit-mask-image:linear-gradient(to_bottom,black_40%,transparent)] transition-opacity duration-200 ${
          isScrolled ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
