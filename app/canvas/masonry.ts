export type MasonryItem = {
  key: string;
  width: number;
  height: number;
};

export type MasonryPlacement = {
  key: string;
  x: number;
  y: number;
};

type MasonryOptions = {
  centerX: number;
  centerY: number;
  availableWidth: number;
  availableHeight: number;
  gap?: number;
};

type PackedItem = {
  item: MasonryItem;
  index: number;
  x: number;
  y: number;
};

type PlacementCandidate = {
  x: number;
  y: number;
  score: number;
};

export function layoutCanvasItemsMasonry(
  items: MasonryItem[],
  {
    centerX,
    centerY,
    availableWidth,
    availableHeight,
    gap = 20,
  }: MasonryOptions,
): MasonryPlacement[] {
  if (!items.length) return [];
  if (
    !Number.isFinite(centerX) ||
    !Number.isFinite(centerY) ||
    !Number.isFinite(availableWidth) ||
    !Number.isFinite(availableHeight) ||
    !Number.isFinite(gap) ||
    gap < 0 ||
    items.some(
      ({ width, height }) =>
        !Number.isFinite(width) ||
        !Number.isFinite(height) ||
        width <= 0 ||
        height <= 0,
    )
  ) {
    throw new Error("Canvas item dimensions are unavailable.");
  }

  const widthLimit = Math.max(1, availableWidth);
  const heightLimit = Math.max(1, availableHeight);
  const targetAspectRatio = widthLimit / heightLimit;
  const packed: PackedItem[] = [];

  const orderedItems = items
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        b.item.width * b.item.height - a.item.width * a.item.height,
    );

  for (const { item, index } of orderedItems) {
    const xCandidates = new Set([0]);
    const yCandidates = new Set([0]);
    for (const placed of packed) {
      xCandidates.add(placed.x);
      xCandidates.add(placed.x + placed.item.width + gap);
      xCandidates.add(placed.x - item.width - gap);
      xCandidates.add(placed.x + placed.item.width - item.width);
      yCandidates.add(placed.y);
      yCandidates.add(placed.y + placed.item.height + gap);
      yCandidates.add(placed.y - item.height - gap);
      yCandidates.add(placed.y + placed.item.height - item.height);
    }

    const existingLeft = Math.min(0, ...packed.map(({ x }) => x));
    const existingTop = Math.min(0, ...packed.map(({ y }) => y));
    const existingRight = Math.max(
      0,
      ...packed.map(({ item: placed, x }) => x + placed.width),
    );
    const existingBottom = Math.max(
      0,
      ...packed.map(({ item: placed, y }) => y + placed.height),
    );

    const candidates: PlacementCandidate[] = [];
    for (const x of xCandidates) {
      for (const y of yCandidates) {
        const left = Math.min(existingLeft, x);
        const top = Math.min(existingTop, y);
        const right = Math.max(existingRight, x + item.width);
        const bottom = Math.max(existingBottom, y + item.height);
        const layoutWidth = right - left;
        const layoutHeight = bottom - top;
        const area = layoutWidth * layoutHeight;
        const aspectPenalty =
          Math.abs(
            Math.log(layoutWidth / layoutHeight / targetAspectRatio),
          ) * area;
        const overflowPenalty =
          Math.max(0, layoutWidth - widthLimit) * layoutHeight * 4 +
          Math.max(0, layoutHeight - heightLimit) * layoutWidth * 4;
        const centerPenalty =
          (Math.abs((left + right) / 2) +
            Math.abs((top + bottom) / 2)) *
          0.001;
        candidates.push({
          x,
          y,
          score: area + aspectPenalty + overflowPenalty + centerPenalty,
        });
      }
    }

    candidates.sort((a, b) => a.score - b.score);
    const candidate = candidates.find(({ x, y }) =>
      packed.every(
        ({ item: placed, x: placedX, y: placedY }) =>
          x + item.width + gap <= placedX ||
          placedX + placed.width + gap <= x ||
          y + item.height + gap <= placedY ||
          placedY + placed.height + gap <= y,
      ),
    );
    if (!candidate) {
      throw new Error("Could not find a non-overlapping canvas layout.");
    }
    packed.push({ item, index, x: candidate.x, y: candidate.y });
  }

  const left = Math.min(...packed.map(({ x }) => x));
  const top = Math.min(...packed.map(({ y }) => y));
  const right = Math.max(
    ...packed.map(({ item, x }) => x + item.width),
  );
  const bottom = Math.max(
    ...packed.map(({ item, y }) => y + item.height),
  );
  const offsetX = centerX - (left + right) / 2;
  const offsetY = centerY - (top + bottom) / 2;
  const placements = new Array<MasonryPlacement>(items.length);

  for (const { item, index, x, y } of packed) {
    placements[index] = {
      key: item.key,
      x: x + item.width / 2 + offsetX,
      y: y + item.height / 2 + offsetY,
    };
  }

  return placements;
}
