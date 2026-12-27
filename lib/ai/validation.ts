import type { AgentCanvasContext, AgentModelResult } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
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
      (key) => !["message", "changes", "actions"].includes(key),
    )
  ) {
    throw new Error("The selected model returned an invalid response.");
  }

  const editableItems = new Map(
    context.items
      .filter((item) => item.editable)
      .map((item) => [item.key, item]),
  );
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

    const target = editableItems.get(candidate.targetKey);
    if (!target || seenTargets.has(candidate.targetKey)) {
      throw new Error(
        "The selected model proposed a change outside the supplied canvas context.",
      );
    }
    seenTargets.add(candidate.targetKey);

    const allowedKeys = new Set([
      "targetKey",
      "rationale",
      "x",
      "y",
      "width",
      "height",
      "fill",
    ]);
    if (Object.keys(candidate).some((key) => !allowedKeys.has(key))) {
      throw new Error("The selected model returned an unsupported canvas change.");
    }

    const change: AgentModelResult["changes"][number] = {
      targetKey: candidate.targetKey,
      rationale: candidate.rationale.trim(),
    };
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
        target.kind !== "frame"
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
        target.kind !== "frame" &&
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
        !/^#[\da-f]{6}$/i.test(candidate.fill)
      ) {
        throw new Error("The selected model returned an invalid frame color.");
      }
      change.fill = candidate.fill;
    }

    if (
      change.x === undefined &&
      change.y === undefined &&
      change.width === undefined &&
      change.height === undefined &&
      change.fill === undefined
    ) {
      throw new Error("The selected model returned an empty canvas change.");
    }
    return change;
  });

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

  return { message: value.message.trim(), changes, actions };
}
