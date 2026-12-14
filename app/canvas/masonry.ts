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
  topY: number;
  availableWidth: number;
  gap?: number;
  maxColumns?: number;
  targetColumnWidth?: number;
};

type MasonryColumn = {
  width: number;
  height: number;
  items: { item: MasonryItem; top: number }[];
};

export function layoutCanvasItemsMasonry(
  items: MasonryItem[],
  {
    centerX,
    topY,
    availableWidth,
    gap = 24,
    maxColumns = 4,
    targetColumnWidth = 280,
  }: MasonryOptions,
): MasonryPlacement[] {
  if (!items.length) return [];
  if (
    !Number.isFinite(centerX) ||
    !Number.isFinite(topY) ||
    !Number.isFinite(availableWidth) ||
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

  const columnGap = Math.max(0, gap);
  const maxColumnCount = Math.max(1, Math.floor(maxColumns));
  const preferredWidth = Math.max(1, targetColumnWidth);
  const width = Math.max(1, availableWidth);
  let columnCount = Math.min(
    items.length,
    maxColumnCount,
    Math.max(
      1,
      Math.floor((width + columnGap) / (preferredWidth + columnGap)),
    ),
  );
  let columns: MasonryColumn[] = [];

  while (columnCount > 0) {
    columns = Array.from({ length: columnCount }, () => ({
      width: 0,
      height: 0,
      items: [],
    }));

    for (const item of items) {
      const shortestColumnIndex = columns.reduce(
        (shortestIndex, column, index) =>
          column.height < columns[shortestIndex].height ? index : shortestIndex,
        0,
      );
      const column = columns[shortestColumnIndex];
      column.items.push({ item, top: column.height });
      column.width = Math.max(column.width, item.width);
      column.height += item.height + columnGap;
    }

    const totalWidth =
      columns.reduce((sum, column) => sum + column.width, 0) +
      columnGap * (columns.length - 1);
    if (totalWidth <= width || columnCount === 1) break;
    columnCount -= 1;
  }

  const totalWidth =
    columns.reduce((sum, column) => sum + column.width, 0) +
    columnGap * (columns.length - 1);
  let columnLeft = centerX - totalWidth / 2;
  const placements: MasonryPlacement[] = [];

  for (const column of columns) {
    for (const { item, top } of column.items) {
      placements.push({
        key: item.key,
        x: columnLeft + column.width / 2,
        y: topY + top + item.height / 2,
      });
    }
    columnLeft += column.width + columnGap;
  }

  return placements;
}
