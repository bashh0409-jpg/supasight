type Point = { x: number; y: number };

export type CanvasLassoTarget = {
  key: string;
  parentKey: string | null;
  points: Point[];
  // Frames must be fully enclosed so items inside them can be lassoed.
  enclose?: boolean;
};

export function isPointInCanvasLasso(point: Point, lasso: readonly Point[]) {
  let inside = false;
  for (let index = 0, previous = lasso.length - 1; index < lasso.length; previous = index++) {
    const a = lasso[index];
    const b = lasso[previous];
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

export function getCanvasLassoSelection(lasso: readonly Point[], targets: readonly CanvasLassoTarget[]) {
  if (lasso.length < 3) return [];
  const xs = lasso.map((point) => point.x);
  const ys = lasso.map((point) => point.y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  const contains = (point: Point) =>
    point.x >= left && point.x <= right && point.y >= top && point.y <= bottom && isPointInCanvasLasso(point, lasso);

  const selected = new Set<string>();
  for (const target of targets) {
    if (target.points.length === 0) continue;
    const hits = target.points.filter(contains).length;
    if (target.enclose ? hits === target.points.length : hits * 2 >= target.points.length) {
      selected.add(target.key);
    }
  }

  const parents = new Map(targets.map((target) => [target.key, target.parentKey]));
  return targets
    .filter((target) => {
      if (!selected.has(target.key)) return false;
      let parent = target.parentKey;
      for (let depth = 0; parent && depth < targets.length; depth++) {
        if (selected.has(parent)) return false;
        parent = parents.get(parent) ?? null;
      }
      return true;
    })
    .map((target) => target.key);
}

// Items touched by the box are selected; frames must be fully inside it.
export function getCanvasMarqueeSelection(start: Point, end: Point, targets: readonly CanvasLassoTarget[]) {
  const left = Math.min(start.x, end.x);
  const right = Math.max(start.x, end.x);
  const top = Math.min(start.y, end.y);
  const bottom = Math.max(start.y, end.y);
  const selected = new Set<string>();
  for (const target of targets) {
    if (target.points.length === 0) continue;
    const xs = target.points.map((point) => point.x);
    const ys = target.points.map((point) => point.y);
    const l = Math.min(...xs);
    const r = Math.max(...xs);
    const t = Math.min(...ys);
    const b = Math.max(...ys);
    const hit = target.enclose
      ? l >= left && r <= right && t >= top && b <= bottom
      : l <= right && r >= left && t <= bottom && b >= top;
    if (hit) selected.add(target.key);
  }
  const parents = new Map(targets.map((target) => [target.key, target.parentKey]));
  return targets
    .filter((target) => {
      if (!selected.has(target.key)) return false;
      let parent = target.parentKey;
      for (let depth = 0; parent && depth < targets.length; depth++) {
        if (selected.has(parent)) return false;
        parent = parents.get(parent) ?? null;
      }
      return true;
    })
    .map((target) => target.key);
}
