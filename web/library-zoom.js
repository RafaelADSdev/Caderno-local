// Zoom math for the reader. A view is { scale, x, y }: the page is translated by (x, y) and then
// scaled from its top-left corner. `base` is the page's untransformed box relative to the stage.

export const minZoom = 1;
export const maxZoom = 5;
export const identity = Object.freeze({ scale: 1, x: 0, y: 0 });

const limit = (value, min, max) => Math.min(max, Math.max(min, value));

// Keeps the page covering the stage while it is larger, and centered while it is smaller.
export function clampView({ scale, x, y }, base, stage) {
  const axis = (offset, start, size, viewport) => {
    const scaled = size * scale;
    if (scaled <= viewport) return (viewport - scaled) / 2 - start;
    return limit(offset, viewport - scaled - start, -start);
  };
  return { scale, x: axis(x, base.left, base.width, stage.width), y: axis(y, base.top, base.height, stage.height) };
}

// Changes the scale while the point under (fx, fy), in stage coordinates, stays in place.
export function zoomAt(view, scale, fx, fy, base, stage) {
  const next = limit(scale, minZoom, maxZoom);
  if (next <= 1.01) return identity;
  const ratio = next / view.scale;
  const x = fx - base.left - ratio * (fx - base.left - view.x);
  const y = fy - base.top - ratio * (fy - base.top - view.y);
  return clampView({ scale: next, x, y }, base, stage);
}

export function panBy(view, dx, dy, base, stage) {
  if (view.scale <= 1) return identity;
  return clampView({ scale: view.scale, x: view.x + dx, y: view.y + dy }, base, stage);
}

export function zoomLabel(scale) {
  return `${Math.round(scale * 100)}%`;
}
