"use client";

import { useCallback, useId, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import type { IconType } from "react-icons";
import {
  RiClaudeFill,
  RiGeminiFill,
  RiGrokAiFill,
  RiOpenaiFill,
  RiQwenAiFill,
} from "react-icons/ri";
import {
  AI_EFFORT_LABELS,
  AI_MODELS,
  AUTO_MODEL_ID,
  getAiEffort,
  getAiModel,
  getAiModelSelectionLabel,
  type AiEffort,
  type AiModelId,
  type AiModelSelectionId,
} from "@/lib/ai/models";
import SidebarFlyout from "./SidebarFlyout";
import Toggle from "./styles/controls/Toggle";

const FOCUS =
  "outline-none focus-visible:ring-1 focus-visible:ring-white/50";

// Keyed by the start of a model's ID, because OpenRouter serves several makers.
type ModelMaker = AiModelId extends `${infer Maker}:${string}` ? Maker : never;

const MAKER_ICONS: Record<ModelMaker, IconType> = {
  qwen: RiQwenAiFill,
  openai: RiOpenaiFill,
  anthropic: RiClaudeFill,
  google: RiGeminiFill,
  xai: RiGrokAiFill,
};

export function ModelIcon({
  modelId,
  size,
}: {
  modelId: AiModelId;
  size: number;
}) {
  const Icon = MAKER_ICONS[modelId.split(":")[0] as ModelMaker];
  return <Icon size={size} aria-hidden="true" className="shrink-0" />;
}

type ModelPickerProps = {
  selectedModelId: AiModelSelectionId;
  efforts: Partial<Record<AiModelId, AiEffort>>;
  allowedModelIds?: AiModelId[];
  disabled: boolean;
  onModelChange: (modelId: AiModelSelectionId) => void;
  onEffortChange: (effort: AiEffort) => void;
};

export default function ModelPicker({
  selectedModelId,
  efforts,
  allowedModelIds,
  disabled,
  onModelChange,
  onEffortChange,
}: ModelPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [lastModelId, setLastModelId] = useState<AiModelId | null>(null);
  const [hasModelsAbove, setHasModelsAbove] = useState(false);
  const [hasModelsBelow, setHasModelsBelow] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const flyoutId = useId();
  const selectedModel = getAiModel(selectedModelId);
  const label = getAiModelSelectionLabel(selectedModelId);
  const selectedEffort = selectedModel
    ? getAiEffort(selectedModel, efforts[selectedModel.id])
    : null;
  const effortLabel = selectedEffort ? AI_EFFORT_LABELS[selectedEffort] : null;

  const close = useCallback(() => {
    if (document.activeElement?.closest("[data-sidebar-flyout]")) {
      triggerRef.current?.focus();
    }
    setIsOpen(false);
    setSearch("");
  }, []);

  const updateListFades = useCallback((list: HTMLElement) => {
    setHasModelsAbove(list.scrollTop > 1);
    setHasModelsBelow(
      list.scrollTop + list.clientHeight < list.scrollHeight - 1,
    );
  }, []);

  // Searching and switching Auto change the list without scrolling it.
  const watchListSize = useCallback(
    (list: HTMLDivElement | null) => {
      if (!list) return;
      const observer = new ResizeObserver(() => updateListFades(list));
      observer.observe(list);
      if (list.firstElementChild) observer.observe(list.firstElementChild);
      return () => observer.disconnect();
    },
    [updateListFades],
  );

  const query = search.trim().toLowerCase();
  const isAuto = selectedModelId === AUTO_MODEL_ID;
  const isAllowed = (modelId: AiModelId) =>
    !allowedModelIds || allowedModelIds.includes(modelId);
  const showAuto = "auto".includes(query);
  // Auto hides the model list, but searching still finds any model.
  const models =
    isAuto && !query
      ? []
      : AI_MODELS.filter((model) => model.label.toLowerCase().includes(query));

  const setAuto = (enabled: boolean) => {
    if (enabled) {
      setLastModelId(selectedModel?.id ?? null);
      onModelChange(AUTO_MODEL_ID);
      return;
    }

    const modelId =
      lastModelId && isAllowed(lastModelId)
        ? lastModelId
        : AI_MODELS.find((model) => isAllowed(model.id))?.id;
    if (modelId) onModelChange(modelId);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`AI model: ${label}${effortLabel ? `, ${effortLabel} effort` : ""}`}
        aria-haspopup="dialog"
        aria-expanded={isOpen && !disabled}
        aria-controls={isOpen && !disabled ? flyoutId : undefined}
        disabled={disabled}
        onClick={() => (isOpen ? close() : setIsOpen(true))}
        className={`flex h-5 max-w-40 items-center font-semibold gap-1 rounded-full bg-white/10 px-2 text-[10px] text-white transition-colors enabled:hover:bg-white/20 disabled:cursor-default disabled:opacity-50 ${FOCUS}`}
      >
        {selectedModel && <ModelIcon modelId={selectedModel.id} size={11} />}
        <span className="truncate">{label}</span>
        {effortLabel && (
          <span className="shrink-0 text-white/50">{effortLabel}</span>
        )}
        <ChevronDown
          size={10}
          aria-hidden="true"
          className="shrink-0 text-white/50"
        />
      </button>

      <SidebarFlyout
        anchorRef={triggerRef}
        ariaLabel="Choose an AI model"
        id={flyoutId}
        isOpen={isOpen && !disabled}
        maxHeight={selectedModel ? 390 : query ? 334 : 96}
        onClose={close}
        placement="side-end"
        width={252}
      >
        <div className="flex h-7 shrink-0 items-center gap-2 px-2">
          <Search
            size={13}
            aria-hidden="true"
            className="shrink-0 text-white/60"
          />
          <input
            type="text"
            autoFocus
            value={search}
            aria-label="Search models"
            placeholder="Search models"
            onChange={(event) => setSearch(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-white outline-none placeholder:text-white/40"
          />
        </div>
        <div className="relative mt-1 min-h-0 flex-1 border-t border-white/10">
          <div
            ref={watchListSize}
            role="group"
            aria-label="Models"
            onScroll={(event) => updateListFades(event.currentTarget)}
            className="h-full overflow-y-auto"
          >
            <div className="pt-1">
              {showAuto && (
                <label
                  className={`flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-white/10 ${
                    isAuto ? "bg-white/10" : ""
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold">Auto</span>
                    {isAuto && (
                      <span className="block font-semibold truncate text-[10px] leading-3.5 text-white/50">
                        Balanced quality and speed
                      </span>
                    )}
                  </span>
                  <Toggle label="Auto" checked={isAuto} onChange={setAuto} />
                </label>
              )}
              {showAuto && models.length > 0 && (
                <div className="mx-2 my-1 border-t border-white/10" />
              )}
              {models.map((model) => {
                const selected = model.id === selectedModelId;
                const allowed = isAllowed(model.id);
                return (
                  <button
                    key={model.id}
                    type="button"
                    aria-pressed={selected}
                    disabled={!allowed}
                    onClick={() => onModelChange(model.id)}
                    className={`flex h-7 mb-1 w-full items-center gap-2 rounded-md px-2 text-left text-xs font-semibold text-white transition-colors enabled:hover:bg-white/10 disabled:cursor-not-allowed disabled:text-white/35 ${
                      selected ? "bg-white/10" : ""
                    } ${FOCUS}`}
                  >
                    <ModelIcon modelId={model.id} size={14} />
                    <span className="truncate">{model.label}</span>
                    <span className="shrink-0 text-white/40">
                      {AI_EFFORT_LABELS[getAiEffort(model, efforts[model.id])]}
                    </span>
                    {selected && (
                      <Check
                        size={12}
                        aria-hidden="true"
                        className="ml-auto shrink-0"
                      />
                    )}
                    {!allowed && (
                      <span className="ml-auto shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] leading-none">
                        Pro
                      </span>
                    )}
                  </button>
                );
              })}
              {!showAuto && models.length === 0 && (
                <p role="status" className="px-2 font-semibold py-1.5 text-xs text-white/40">
                  No models found
                </p>
              )}
            </div>
          </div>
          {hasModelsAbove && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-[#333] via-[#333]/70 to-transparent"
            />
          )}
          {hasModelsBelow && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#333] via-[#333]/70 to-transparent"
            />
          )}
        </div>
        {selectedModel && (
          <div
            role="group"
            aria-label={`${selectedModel.label} effort`}
            className="mt-1 shrink-0 border-t border-white/10 pt-1.5"
          >
            <p className="px-2 pb-1 text-[10px] font-semibold text-white/40">
              Effort
            </p>
            <div className="flex gap-1">
              {selectedModel.efforts.map((effort) => (
                <button
                  key={effort}
                  type="button"
                  aria-pressed={effort === selectedEffort}
                  onClick={() => onEffortChange(effort)}
                  className={`h-6 flex-1 rounded-md text-[11px] font-semibold transition-colors ${
                    effort === selectedEffort
                      ? "bg-white/20 text-white"
                      : "text-white/60 hover:bg-white/10 hover:text-white"
                  } ${FOCUS}`}
                >
                  {AI_EFFORT_LABELS[effort]}
                </button>
              ))}
            </div>
          </div>
        )}
      </SidebarFlyout>
    </>
  );
}
