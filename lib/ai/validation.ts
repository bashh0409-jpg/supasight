import {
  CANVAS_CROP_SIDES,
  CANVAS_GRADE_FIELDS,
  CANVAS_VIDEO_SPEEDS,
  EMPTY_CANVAS_CROP,
  getCanvasGradeRange,
  MIN_CANVAS_VIDEO_CLIP,
} from "../canvas-appearance";
import type {
  AgentAutoLayout,
  AgentCanvasContext,
  AgentCanvasItemContext,
  AgentCrop,
  AgentGrade,
  AgentModelResult,
  AgentProposalChange,
  AgentQuestion,
  AgentTypography,
  AgentVideoEdit,
} from "./types";

export const MAX_AGENT_CREATED_ITEMS = 40;
export const MAX_AGENT_TEXT_LENGTH = 4000;
export const MAX_AGENT_CONTEXT_TEXT_LENGTH = 1000;
export const MAX_AGENT_QUESTIONS = 3;
export const MAX_AGENT_QUESTION_OPTIONS = 4;
export const AGENT_NEW_KEY_PATTERN = /^new:[\w-]{1,40}$/;
const AGENT_QUESTION_ID_PATTERN = /^[\w-]{1,40}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const HEX = /^#[\da-f]{6}$/i;
const ALIGNS = ["start", "center", "end"] as const;
const SIZINGS = ["fixed", "hug", "fill"] as const;
const PADDING_SIDES = ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"] as const;

function inRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function option<T extends string>(value: unknown, options: readonly T[]): T | undefined {
  return options.find((item) => item === value);
}

export function parseAgentTypography(value: unknown): AgentTypography | null {
  if (!isRecord(value) || Array.isArray(value)) return null;
  const result: AgentTypography = {};
  for (const [key, input] of Object.entries(value)) {
    if (input === undefined) continue;
    switch (key) {
      case "fontFamily":
        if (typeof input !== "string" || !input.trim() || input.length > 100 || !/^[\p{L}\p{N} .'&+-]+$/u.test(input.trim())) return null;
        result.fontFamily = input.trim();
        break;
      case "fontWeight":
        if (!inRange(input, 100, 900)) return null;
        result.fontWeight = Math.round(input / 100) * 100;
        break;
      case "fontSize":
        if (!inRange(input, 1, 1000)) return null;
        result.fontSize = input;
        break;
      case "color":
        if (typeof input !== "string" || !HEX.test(input)) return null;
        result.color = input;
        break;
      case "textAlign": {
        const align = option(input, ["left", "center", "right", "justify"] as const);
        if (!align) return null;
        result.textAlign = align;
        break;
      }
      case "verticalAlign": {
        const align = option(input, ["top", "middle", "bottom"] as const);
        if (!align) return null;
        result.verticalAlign = align;
        break;
      }
      case "textCase": {
        const textCase = option(input, ["none", "uppercase", "lowercase", "capitalize"] as const);
        if (!textCase) return null;
        result.textCase = textCase;
        break;
      }
      case "lineHeight":
        if (!inRange(input, 0.5, 5)) return null;
        result.lineHeight = input;
        break;
      case "letterSpacing":
        if (!inRange(input, -0.5, 2)) return null;
        result.letterSpacing = input;
        break;
      case "decoration": {
        if (typeof input !== "string") return null;
        const parts = input === "none" ? [] : input.trim().split(/\s+/);
        const known = ["underline", "strikethrough", "italic"];
        if (parts.some((part) => !known.includes(part))) return null;
        result.decoration = known.filter((part) => parts.includes(part)).join(" ") || "none";
        break;
      }
      default:
        return null;
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}

export function parseAgentAutoLayout(value: unknown): AgentAutoLayout | null {
  if (!isRecord(value) || Array.isArray(value)) return null;
  const result: AgentAutoLayout = {};
  for (const [key, input] of Object.entries(value)) {
    if (input === undefined) continue;
    if (key === "direction") {
      const direction = option(input, ["horizontal", "vertical"] as const);
      if (!direction) return null;
      result.direction = direction;
    } else if (key === "wrap") {
      if (typeof input !== "boolean") return null;
      result.wrap = input;
    } else if (key === "alignX" || key === "alignY") {
      const align = option(input, ALIGNS);
      if (!align) return null;
      result[key] = align;
    } else if (key === "gap" || key === "padding") {
      if (!inRange(input, 0, 10_000)) return null;
      result[key] = input;
    } else {
      const side = option(key, PADDING_SIDES);
      if (!side || !inRange(input, 0, 10_000)) return null;
      result[side] = input;
    }
  }
  return result;
}

export function parseAgentCrop(value: unknown): AgentCrop | null {
  if (!isRecord(value) || Array.isArray(value)) return null;
  const result: AgentCrop = {};
  for (const [key, input] of Object.entries(value)) {
    if (input === undefined) continue;
    const side = CANVAS_CROP_SIDES.find((item) => item === key);
    if (!side || !inRange(input, 0, 95)) return null;
    result[side] = input;
  }
  return Object.keys(result).length > 0 ? result : null;
}

export function parseAgentGrade(value: unknown): AgentGrade | null {
  if (!isRecord(value) || Array.isArray(value)) return null;
  const result: AgentGrade = {};
  for (const [key, input] of Object.entries(value)) {
    if (input === undefined) continue;
    const field = CANVAS_GRADE_FIELDS.find((item) => item === key);
    if (!field) return null;
    const range = getCanvasGradeRange(field);
    const min = field === "fade" || field === "grain" ? 0 : -range;
    if (!inRange(input, min, range)) return null;
    result[field] = input;
  }
  return Object.keys(result).length > 0 ? result : null;
}

export function parseAgentVideo(value: unknown): AgentVideoEdit | null {
  if (!isRecord(value) || Array.isArray(value)) return null;
  const result: AgentVideoEdit = {};
  for (const [key, input] of Object.entries(value)) {
    if (input === undefined) continue;
    if (key === "start") {
      if (!inRange(input, 0, 24 * 60 * 60)) return null;
      result.start = input;
    } else if (key === "end") {
      if (input !== null && !inRange(input, 0, 24 * 60 * 60)) return null;
      result.end = input;
    } else if (key === "speed") {
      if (typeof input !== "number" || !CANVAS_VIDEO_SPEEDS.some((speed) => speed === input)) return null;
      result.speed = input;
    } else if (key === "volume") {
      if (!inRange(input, 0, 100)) return null;
      result.volume = Math.round(input);
    } else {
      return null;
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}

function cropFits(crop: AgentCrop, current: AgentCrop | undefined) {
  const next = { ...EMPTY_CANVAS_CROP, ...current, ...crop };
  return next.left + next.right <= 95 && next.top + next.bottom <= 95;
}

export function parseAgentQuestions(value: unknown): AgentQuestion[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_AGENT_QUESTIONS) return null;

  const questions: AgentQuestion[] = [];
  const questionIds = new Set<string>();
  for (const [questionIndex, candidate] of value.entries()) {
    if (
      !isRecord(candidate) ||
      Object.keys(candidate).some((key) => !["id", "prompt", "options", "multiple"].includes(key)) ||
      typeof candidate.prompt !== "string" ||
      !candidate.prompt.trim() ||
      candidate.prompt.trim().length > 200 ||
      !Array.isArray(candidate.options) ||
      candidate.options.length < 2 ||
      candidate.options.length > MAX_AGENT_QUESTION_OPTIONS ||
      (candidate.multiple !== undefined && typeof candidate.multiple !== "boolean")
    ) {
      return null;
    }
    const multiple = candidate.multiple === true;

    const id =
      candidate.id === undefined
        ? `question-${questionIndex + 1}`
        : typeof candidate.id === "string"
          ? candidate.id.trim()
          : "";
    if (!AGENT_QUESTION_ID_PATTERN.test(id) || questionIds.has(id)) return null;
    questionIds.add(id);

    const options: AgentQuestion["options"] = [];
    const optionIds = new Set<string>();
    const labels = new Set<string>();
    let recommendedSeen = false;
    for (const [optionIndex, option] of candidate.options.entries()) {
      if (
        !isRecord(option) ||
        Object.keys(option).some((key) => !["id", "label", "recommended"].includes(key)) ||
        typeof option.label !== "string" ||
        !option.label.trim() ||
        option.label.trim().length > 80 ||
        (option.recommended !== undefined && typeof option.recommended !== "boolean")
      ) {
        return null;
      }
      const optionId =
        option.id === undefined
          ? `option-${optionIndex + 1}`
          : typeof option.id === "string"
            ? option.id.trim()
            : "";
      const label = option.label.trim();
      if (!AGENT_QUESTION_ID_PATTERN.test(optionId) || optionIds.has(optionId) || labels.has(label.toLowerCase())) {
        return null;
      }
      optionIds.add(optionId);
      labels.add(label.toLowerCase());
      const recommended = option.recommended === true && (multiple || !recommendedSeen);
      if (recommended) recommendedSeen = true;
      options.push({
        id: optionId,
        label,
        ...(recommended ? { recommended: true } : {}),
      });
    }

    questions.push({
      id,
      prompt: candidate.prompt.trim(),
      options,
      ...(multiple ? { multiple: true } : {}),
    });
  }
  return questions;
}

function videoFits(video: AgentVideoEdit, current: AgentVideoEdit | undefined, duration: number | undefined) {
  const start = video.start ?? current?.start ?? 0;
  const end = video.end === null ? duration : (video.end ?? current?.end ?? duration);
  if (duration !== undefined && (start > duration || (typeof end === "number" && end > duration + 0.01))) return false;
  if (typeof end === "number" && end < start + MIN_CANVAS_VIDEO_CLIP) return false;
  return true;
}

export function validateAgentModelResult(
  value: unknown,
  context: AgentCanvasContext,
): AgentModelResult {
  if (
    !isRecord(value) ||
    typeof value.message !== "string" ||
    !value.message.trim() ||
    value.message.length > 5000 ||
    !Array.isArray(value.changes) ||
    (value.actions !== undefined && !Array.isArray(value.actions)) ||
    Object.keys(value).some(
      (key) => !["message", "changes", "actions", "questions"].includes(key),
    )
  ) {
    throw new Error("The selected model returned an invalid response.");
  }

  const questions = parseAgentQuestions(value.questions);
  if (!questions) {
    throw new Error("The selected model returned invalid clarification questions.");
  }

  const editableItems = new Map(
    context.items
      .filter((item) => item.editable)
      .map((item) => [item.key, item]),
  );
  const styleItems = new Map(
    context.items
      .filter((item) => !item.editable && item.styleEditable && item.kind === "frame")
      .map((item) => [item.key, item]),
  );
  const createdFrames = new Set<string>();
  let createdCount = 0;
  for (const candidate of value.changes) {
    if (!isRecord(candidate) || candidate.create === undefined) continue;
    createdCount++;
    if (candidate.create === "frame" && typeof candidate.targetKey === "string") {
      createdFrames.add(candidate.targetKey);
    }
  }
  if (createdCount > 0 && !context.canCreate) {
    throw new Error("The selected model cannot add items to this canvas.");
  }
  if (createdCount > MAX_AGENT_CREATED_ITEMS) {
    throw new Error("The selected model proposed too many new canvas items.");
  }

  const seenTargets = new Set<string>();
  const changes = value.changes.map((candidate) => {
    if (
      !isRecord(candidate) ||
      typeof candidate.targetKey !== "string" ||
      typeof candidate.rationale !== "string" ||
      !candidate.rationale.trim() ||
      candidate.rationale.length > 500
    ) {
      throw new Error("The selected model returned an invalid canvas proposal.");
    }

    const create = option(candidate.create, ["text", "frame"] as const);
    if (candidate.create !== undefined && (!create || !AGENT_NEW_KEY_PATTERN.test(candidate.targetKey))) {
      throw new Error("The selected model returned an invalid new canvas item.");
    }
    const styleOnly = !create && styleItems.has(candidate.targetKey);
    const target: Pick<AgentCanvasItemContext, "kind" | "width" | "height"> | undefined = create
      ? { kind: create, width: 1, height: 1 }
      : (editableItems.get(candidate.targetKey) ?? styleItems.get(candidate.targetKey));
    if (!target || seenTargets.has(candidate.targetKey)) {
      throw new Error(
        "The selected model proposed a change outside the supplied canvas context.",
      );
    }
    seenTargets.add(candidate.targetKey);

    const allowedKeys = new Set([
      "targetKey",
      "rationale",
      "create",
      "name",
      "parentKey",
      "x",
      "y",
      "width",
      "height",
      "fill",
      "text",
      "typography",
      "autoLayout",
      "sizingX",
      "sizingY",
      "crop",
      "grade",
      "video",
    ]);
    if (Object.keys(candidate).some((key) => !allowedKeys.has(key))) {
      throw new Error("The selected model returned an unsupported canvas change.");
    }
    if (styleOnly && ["x", "y", "width", "height"].some((key) => candidate[key] !== undefined)) {
      throw new Error("The selected model cannot move or resize the selected frame.");
    }

    const change: AgentProposalChange = {
      targetKey: candidate.targetKey,
      rationale: candidate.rationale.trim(),
    };
    if (create) change.create = create;
    if (candidate.name !== undefined) {
      if (create !== "frame" || typeof candidate.name !== "string" || !candidate.name.trim() || candidate.name.length > 100) {
        throw new Error("The selected model returned an invalid frame name.");
      }
      change.name = candidate.name.trim();
    }
    if (candidate.parentKey !== undefined) {
      const parentKey = candidate.parentKey;
      const parent = typeof parentKey === "string" ? (editableItems.get(parentKey) ?? styleItems.get(parentKey)) : undefined;
      if (
        !create ||
        typeof parentKey !== "string" ||
        parentKey === candidate.targetKey ||
        (parent?.kind !== "frame" && !createdFrames.has(parentKey))
      ) {
        throw new Error("The selected model placed a new item outside the supplied frames.");
      }
      change.parentKey = parentKey;
    }

    for (const key of ["x", "y"] as const) {
      const coordinate = candidate[key];
      if (coordinate === undefined) continue;
      if (
        typeof coordinate !== "number" ||
        !Number.isFinite(coordinate) ||
        Math.abs(coordinate) > 1_000_000
      ) {
        throw new Error("The selected model returned an invalid canvas position.");
      }
      change[key] = coordinate;
    }

    const hasWidth = candidate.width !== undefined;
    const hasHeight = candidate.height !== undefined;
    if (hasWidth || hasHeight) {
      if (
        target.kind !== "image" &&
        target.kind !== "video" &&
        target.kind !== "frame" &&
        target.kind !== "text"
      ) {
        throw new Error("The selected model cannot resize this canvas item.");
      }
      for (const key of ["width", "height"] as const) {
        const dimension = candidate[key];
        if (dimension === undefined) continue;
        if (
          typeof dimension !== "number" ||
          !Number.isFinite(dimension) ||
          dimension < 1 ||
          dimension > 20_000
        ) {
          throw new Error("The selected model returned an invalid canvas size.");
        }
        change[key] = dimension;
      }
      if (
        (target.kind === "image" || target.kind === "video") &&
        candidate.crop === undefined &&
        (!hasWidth ||
          !hasHeight ||
          typeof change.width !== "number" ||
          typeof change.height !== "number" ||
          Math.abs(
            change.width / change.height - target.width / target.height,
          ) > 0.02)
      ) {
        throw new Error(
          "The selected model returned a media size that would distort its aspect ratio.",
        );
      }
    }

    if (candidate.fill !== undefined) {
      if (
        target.kind !== "frame" ||
        typeof candidate.fill !== "string" ||
        !HEX.test(candidate.fill)
      ) {
        throw new Error("The selected model returned an invalid frame color.");
      }
      change.fill = candidate.fill;
    }

    if (candidate.text !== undefined) {
      if (target.kind !== "text" || typeof candidate.text !== "string" || !candidate.text.trim() || candidate.text.length > MAX_AGENT_TEXT_LENGTH) {
        throw new Error("The selected model returned invalid text.");
      }
      change.text = candidate.text;
    }
    if (create === "text" && change.text === undefined) {
      throw new Error("The selected model returned a new text item without text.");
    }
    if (candidate.typography !== undefined) {
      const typography = target.kind === "text" ? parseAgentTypography(candidate.typography) : null;
      if (!typography) throw new Error("The selected model returned invalid typography.");
      change.typography = typography;
    }
    if (candidate.autoLayout !== undefined) {
      if (target.kind !== "frame") throw new Error("The selected model can only add auto layout to frames.");
      if (candidate.autoLayout === null) change.autoLayout = null;
      else {
        const autoLayout = parseAgentAutoLayout(candidate.autoLayout);
        if (!autoLayout) throw new Error("The selected model returned invalid auto layout settings.");
        change.autoLayout = autoLayout;
      }
    }
    const media = target.kind === "image" || target.kind === "video";
    const current = create ? undefined : (editableItems.get(candidate.targetKey) ?? styleItems.get(candidate.targetKey));
    if (candidate.crop !== undefined) {
      if (!media || create) throw new Error("The selected model can only crop images and videos.");
      if (candidate.crop === null) change.crop = null;
      else {
        const crop = parseAgentCrop(candidate.crop);
        if (!crop || !cropFits(crop, current?.crop)) throw new Error("The selected model returned an invalid crop.");
        change.crop = crop;
      }
    }
    if (candidate.grade !== undefined) {
      if (!media || create) throw new Error("The selected model can only color grade images and videos.");
      if (candidate.grade === null) change.grade = null;
      else {
        const grade = parseAgentGrade(candidate.grade);
        if (!grade) throw new Error("The selected model returned an invalid color grade.");
        change.grade = grade;
      }
    }
    if (candidate.video !== undefined) {
      if (target.kind !== "video" || create) throw new Error("The selected model can only change playback on videos.");
      if (candidate.video === null) change.video = null;
      else {
        const video = parseAgentVideo(candidate.video);
        if (!video || !videoFits(video, current?.video, current?.duration)) {
          throw new Error("The selected model returned an invalid video trim.");
        }
        change.video = video;
      }
    }

    for (const key of ["sizingX", "sizingY"] as const) {
      if (candidate[key] === undefined) continue;
      const sizing = option(candidate[key], SIZINGS);
      if (!sizing || (sizing === "hug" && target.kind !== "frame" && target.kind !== "text")) {
        throw new Error("The selected model returned an invalid auto layout size.");
      }
      change[key] = sizing;
    }

    if (Object.keys(change).length <= 2) {
      throw new Error("The selected model returned an empty canvas change.");
    }
    return change;
  });

  const parents = new Map(changes.map((change) => [change.targetKey, change.parentKey]));
  for (const change of changes) {
    let parent = change.parentKey;
    for (let depth = 0; parent && createdFrames.has(parent); depth++) {
      if (parent === change.targetKey || depth > changes.length) {
        throw new Error("The selected model nested new frames inside each other.");
      }
      parent = parents.get(parent);
    }
  }

  const actionsValue = value.actions ?? [];
  if (actionsValue.length > 1) {
    throw new Error("The selected model returned too many image actions.");
  }
  const actions = actionsValue.map((candidate) => {
    if (
      !isRecord(candidate) ||
      Object.keys(candidate).some((key) => !["type", "targetKey"].includes(key)) ||
      candidate.type !== "remove_background" ||
      typeof candidate.targetKey !== "string"
    ) {
      throw new Error("The selected model returned an unsupported image action.");
    }

    const target = editableItems.get(candidate.targetKey);
    if (
      !target ||
      context.scope !== "selection" ||
      context.selectedKey !== candidate.targetKey
    ) {
      throw new Error(
        "The selected model proposed an image action outside the selected item.",
      );
    }
    return { type: "remove_background" as const, targetKey: candidate.targetKey };
  });

  if (actions.some((action) => editableItems.get(action.targetKey)?.kind !== "image")) {
    return {
      message: "Background removal only works on a selected image.",
      changes: [],
      actions: [],
    };
  }

  if (questions.length > 0 && (changes.length > 0 || actions.length > 0)) {
    throw new Error("The selected model asked a question and also proposed canvas changes.");
  }

  return {
    message: value.message.trim(),
    changes,
    actions,
    ...(questions.length > 0 ? { questions } : {}),
  };
}
