/**
 * Original composition guide geometry. All coordinates are DOM-pixel space and
 * are rendered as SVG overlays; nothing here ever touches captured pixels.
 */

export const GOLDEN_RATIO = (1 + Math.sqrt(5)) / 2;

export interface GuidePoint {
  x: number;
  y: number;
}

export interface GuideRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GuideLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface GuideArc {
  start: GuidePoint;
  end: GuidePoint;
  center: GuidePoint;
  radius: number;
  d: string;
}

export interface GoldenSpiralGeometry {
  frame: GuideRect;
  squares: GuideRect[];
  boundaries: GuideLine[];
  arcs: GuideArc[];
  spiralPath: string;
  subdivisions: number;
}

function fmt(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

/**
 * Builds a centered φ:1 golden rectangle inside the crop frame using uniform
 * scale (so panoramic frames never distort the spiral), then subdivides it
 * into squares with quarter-circle arcs.
 */
export function buildGoldenSpiralGeometry(
  width: number,
  height: number,
  subdivisions = 7,
): GoldenSpiralGeometry {
  const empty: GoldenSpiralGeometry = {
    frame: { x: 0, y: 0, w: 0, h: 0 },
    squares: [],
    boundaries: [],
    arcs: [],
    spiralPath: '',
    subdivisions: 0,
  };
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !(width > 0) ||
    !(height > 0)
  ) {
    return empty;
  }
  const steps = Math.max(1, Math.floor(Number.isFinite(subdivisions) ? subdivisions : 7));
  let frameW: number;
  let frameH: number;
  if (width / height >= GOLDEN_RATIO) {
    frameH = height;
    frameW = height * GOLDEN_RATIO;
  } else {
    frameW = width;
    frameH = width / GOLDEN_RATIO;
  }
  const frame: GuideRect = {
    x: (width - frameW) / 2,
    y: (height - frameH) / 2,
    w: frameW,
    h: frameH,
  };

  let rx = frame.x;
  let ry = frame.y;
  let rw = frame.w;
  let rh = frame.h;
  const squares: GuideRect[] = [];
  const boundaries: GuideLine[] = [];
  const arcs: GuideArc[] = [];
  let spiralPath = '';

  for (let i = 0; i < steps; i++) {
    const orientation = i % 4;
    if (rw <= 0 || rh <= 0) break;
    let side: number;
    let square: GuideRect;
    let center: GuidePoint;
    let start: GuidePoint;
    let end: GuidePoint;

    if (orientation === 0) {
      // Cut the largest square from the left edge.
      side = rh;
      square = { x: rx, y: ry, w: side, h: side };
      center = { x: square.x + side, y: square.y + side };
      start = { x: square.x, y: square.y + side };
      end = { x: square.x + side, y: square.y };
      rx += side;
      rw -= side;
      boundaries.push({ x1: rx, y1: square.y, x2: rx, y2: square.y + side });
    } else if (orientation === 1) {
      // Cut from the top edge.
      side = rw;
      square = { x: rx, y: ry, w: side, h: side };
      center = { x: square.x, y: square.y + side };
      start = { x: square.x, y: square.y };
      end = { x: square.x + side, y: square.y + side };
      ry += side;
      rh -= side;
      boundaries.push({ x1: square.x, y1: ry, x2: square.x + side, y2: ry });
    } else if (orientation === 2) {
      // Cut from the right edge.
      side = rh;
      square = { x: rx + rw - side, y: ry, w: side, h: side };
      center = { x: square.x, y: square.y };
      start = { x: square.x + side, y: square.y };
      end = { x: square.x, y: square.y + side };
      rw -= side;
      boundaries.push({ x1: rx + rw, y1: ry, x2: rx + rw, y2: ry + side });
    } else {
      // Cut from the bottom edge.
      side = rw;
      square = { x: rx, y: ry + rh - side, w: side, h: side };
      center = { x: square.x + side, y: square.y };
      start = { x: square.x + side, y: square.y + side };
      end = { x: square.x, y: square.y };
      rh -= side;
      boundaries.push({ x1: rx, y1: ry + rh, x2: rx + side, y2: ry + rh });
    }
    if (side <= 0.01) break;
    const d = `M ${fmt(start.x)} ${fmt(start.y)} A ${fmt(side)} ${fmt(side)} 0 0 1 ${fmt(end.x)} ${fmt(end.y)}`;
    arcs.push({ start, end, center, radius: side, d });
    if (!spiralPath) spiralPath = d;
    else spiralPath += ` A ${fmt(side)} ${fmt(side)} 0 0 1 ${fmt(end.x)} ${fmt(end.y)}`;
    squares.push(square);
  }

  return {
    frame,
    squares,
    boundaries,
    arcs,
    spiralPath,
    subdivisions: squares.length,
  };
}
