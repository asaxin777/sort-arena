import type { Lane } from "./player";

export const VIEW_MODES = [
  { id: "bars", label: "長條", note: "長條高度對應數值。" },
  { id: "wheel", label: "圓形", note: "順時針代表索引，半徑代表數值。" },
  { id: "spiral", label: "螺旋", note: "由內而外是索引，光點大小與顏色反映數值。" },
  { id: "scatter", label: "散點", note: "橫軸是索引，縱軸是數值。" },
  { id: "photo", label: "圖片排序", note: "由左至右、由上至下拼回原圖。" },
] as const;

export type ViewMode = (typeof VIEW_MODES)[number]["id"];
export type Palette = { low: string; high: string; active: string; background: string };
export const CANVAS_PIVOT_COLOR = "#d8bbff";

export const PALETTES = {
  aurora: { low: "#806cff", high: "#69f6c4", active: "#fff09d", background: "#0d1022" },
  sunset: { low: "#7236bf", high: "#ff9365", active: "#fff1bd", background: "#180d1c" },
  ocean: { low: "#356bff", high: "#62f5df", active: "#ffeea1", background: "#081521" },
  candy: { low: "#b88aff", high: "#ff788c", active: "#fff4b1", background: "#1d1127" },
} satisfies Record<string, Palette>;

export type PaletteMode = "theme" | keyof typeof PALETTES | "custom";
export type ChartOptions = {
  view: ViewMode;
  palette: Palette;
  photo: HTMLImageElement | null;
  photoSide: number;
  scaleMax: number;
  festival?: string;
};

export function parsePalette(value: string | null): Palette {
  try {
    const saved = JSON.parse(value ?? "null") as Partial<Palette> | null;
    if (saved && Object.keys(PALETTES.aurora).every(key =>
      typeof saved[key as keyof Palette] === "string" && /^#[\da-f]{6}$/i.test(saved[key as keyof Palette]!),
    )) return saved as Palette;
  } catch {
    // Invalid saved preferences fall back to the initial palette.
  }
  return PALETTES.aurora;
}

export async function decodePhoto(url: string): Promise<HTMLImageElement> {
  const photo = new Image();
  photo.src = url;
  await photo.decode();
  return photo;
}

const TWO_PI = Math.PI * 2;

function mixColor(low: string, high: string, progress: number): string {
  const start = Number.parseInt(low.slice(1), 16);
  const end = Number.parseInt(high.slice(1), 16);
  const channels = [16, 8, 0].map(shift =>
    Math.round(((start >> shift) & 255) * (1 - progress) + ((end >> shift) & 255) * progress),
  );
  return `rgb(${channels.join(",")})`;
}

export function chartSize(view: ViewMode): [number, number] {
  return view === "wheel" || view === "spiral" ? [720, 480] : [720, 420];
}

function paintPhoto(
  ctx: CanvasRenderingContext2D,
  lane: Lane,
  width: number,
  height: number,
  { photo, photoSide: side, palette }: ChartOptions,
): void {
  if (!photo) return;
  const scale = Math.min((width - 34) / photo.naturalWidth, (height - 28) / photo.naturalHeight);
  const tileW = photo.naturalWidth * scale / side;
  const tileH = photo.naturalHeight * scale / side;
  const originX = (width - tileW * side) / 2;
  const originY = (height - tileH * side) / 2;
  const sourceW = photo.naturalWidth / side;
  const sourceH = photo.naturalHeight / side;
  const active = new Set(lane.active);
  const gap = lane.done ? 0 : Math.min(2.5, tileW * 0.055, tileH * 0.055);

  lane.values.forEach((value, index) => {
    const tile = value - 1;
    const col = index % side;
    const row = Math.floor(index / side);
    const x = Math.round(originX + col * tileW);
    const y = Math.round(originY + row * tileH);
    const drawnW = Math.round(originX + (col + 1) * tileW) - x - gap;
    const drawnH = Math.round(originY + (row + 1) * tileH) - y - gap;
    ctx.drawImage(photo, tile % side * sourceW, Math.floor(tile / side) * sourceH, sourceW, sourceH,
      x, y, drawnW, drawnH);
    if (active.has(index) || lane.pivot === index) {
      ctx.strokeStyle = lane.pivot === index ? CANVAS_PIVOT_COLOR : palette.active;
      ctx.lineWidth = 3;
      if (drawnW > 3 && drawnH > 3) ctx.strokeRect(x + 1.5, y + 1.5, drawnW - 3, drawnH - 3);
    }
  });
  ctx.strokeStyle = lane.done ? palette.high : "#ffffff30";
  ctx.lineWidth = lane.done ? 2 : 1;
  ctx.strokeRect(originX - 1, originY - 1, tileW * side + 2, tileH * side + 2);
}

type PaintBar = (ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, color: string, index: number) => void;

export function paintRaceChart(
  ctx: CanvasRenderingContext2D,
  lane: Lane,
  width: number,
  height: number,
  options: ChartOptions,
  paintBar?: PaintBar,
): void {
  const { palette, view } = options;
  ctx.save();
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width / 2, height * 0.4, 5, width / 2, height * 0.45, width * 0.72);
  glow.addColorStop(0, palette.low + "28");
  glow.addColorStop(1, palette.background + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  if (view === "photo") {
    paintPhoto(ctx, lane, width, height, options);
    ctx.restore();
    return;
  }

  const count = lane.values.length;
  const max = options.scaleMax;
  const step = TWO_PI / count;
  const cx = width / 2;
  const cy = height / 2;
  const compact = width <= 240;
  const radius = Math.min(cx, cy) * (compact ? 0.94 : 0.88);
  const left = compact ? 10 : 30;
  const bottom = height - (compact ? 7 : 28);
  const vertical = bottom - (compact ? 7 : 25);
  const spacing = (width - left * 2) / count;

  if (view === "wheel" || view === "spiral") {
    ctx.strokeStyle = palette.high + "32";
    ctx.lineWidth = 1;
    for (const ring of [0.28, 0.53, 0.78, 1]) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * ring, 0, TWO_PI);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = palette.high + "35";
    for (let line = 0; line <= 4; line++) {
      const y = bottom - vertical * line / 4;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(width - left, y);
      ctx.stroke();
    }
  }

  const active = new Set(lane.active);
  const settled = new Set(lane.sorted);
  let lastPoint: [number, number] | null = null;

  lane.values.forEach((value, index) => {
    const t = value / max;
    const normal = mixColor(palette.low, palette.high, t);
    const pivot = lane.pivot === index;
    const highlighted = active.has(index);
    const color = pivot ? CANVAS_PIVOT_COLOR : highlighted ? palette.active : normal;
    const outside = lane.range && (index < lane.range[0] || index > lane.range[1]);
    const settledHere = settled.has(index);
    const x = left + (index + 0.5) * spacing;
    const y = bottom - vertical * t;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.globalAlpha = outside && !settledHere && !highlighted && !pivot ? 0.38 : 1;
    ctx.shadowBlur = highlighted || pivot ? 13 : 0;
    ctx.shadowColor = color;

    if (view === "wheel") {
      const angle = -Math.PI / 2 + index * step;
      const gap = Math.min(0.025, step * 0.13);
      const inner = radius * 0.18;
      const outer = inner + (radius - inner) * Math.max(t, 0.035);
      ctx.beginPath();
      ctx.arc(cx, cy, outer, angle + gap, angle + step - gap);
      ctx.arc(cx, cy, inner, angle + step - gap, angle + gap, true);
      ctx.closePath();
      ctx.fill();
      if (settledHere) {
        ctx.strokeStyle = "#ffffff75";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } else if (view === "spiral") {
      const progress = index / Math.max(1, count - 1);
      const angle = -Math.PI / 2 + progress * Math.PI * 4.6;
      const distance = radius * (0.14 + progress * 0.79);
      const px = cx + Math.cos(angle) * distance;
      const py = cy + Math.sin(angle) * distance;
      const dot = Math.min(11, 2.6 + t * (count > 65 ? 4 : 7));
      if (lastPoint) {
        ctx.strokeStyle = normal;
        ctx.lineWidth = 1.2;
        ctx.globalAlpha *= 0.58;
        ctx.beginPath();
        ctx.moveTo(...lastPoint);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.globalAlpha /= 0.58;
      }
      lastPoint = [px, py];
      paintDot(ctx, px, py, dot, color, settledHere);
    } else if (view === "scatter") {
      paintDot(ctx, x, y, Math.max(3, Math.min(7, spacing * 0.28)), color, settledHere);
    } else {
      const barWidth = Math.max(2, spacing * 0.72);
      const barHeight = Math.max(3, vertical * t);
      if (paintBar) {
        paintBar(ctx, x - barWidth / 2, bottom - barHeight, barWidth, barHeight, color, index);
      } else {
        const surface = ctx.createLinearGradient(x, y, x, bottom);
        surface.addColorStop(0, color);
        surface.addColorStop(1, mixColor(palette.low, palette.background, 0.27));
        ctx.fillStyle = surface;
        ctx.beginPath();
        ctx.roundRect(x - barWidth / 2, bottom - barHeight, barWidth, barHeight, Math.min(barWidth / 2, 7));
        ctx.fill();
        if (settledHere) {
          ctx.strokeStyle = "#ffffff75";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
  });
  ctx.restore();
}

function paintDot(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, settled: boolean) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TWO_PI);
  ctx.fillStyle = color;
  ctx.fill();
  if (settled) {
    ctx.strokeStyle = "#ffffffa0";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}
