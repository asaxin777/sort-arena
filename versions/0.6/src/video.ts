import { SortAudio, type SoundPreset } from "./audio";
import { createLane, advanceLane, laneTitle, type Lane } from "./player";
import { candyCanePath, FESTIVAL_BARS } from "./themeArt";
import { chartSize, paintRaceChart, VIEW_MODES, type ChartOptions } from "./visuals";

export type VideoLane = {
  input: readonly number[];
  lane: Lane;
  group?: { id: string; label: string; short: string };
};

export const VIDEO_RESOLUTIONS = { small: [640, 360], medium: [960, 540], high: [1280, 720] } as const;
export type VideoResolution = keyof typeof VIDEO_RESOLUTIONS;
export type VideoFormat = 'auto' | 'webm' | 'mp4';

export type VideoSettings = {
  seconds: number;
  portrait: boolean;
  format: VideoFormat;
  resolution: VideoResolution;
  audio: boolean;
  preset: SoundPreset;
  volume: number;
};

type Recording = { blob: Blob; extension: "mp4" | "webm" };

export function canRecordVideo(): boolean {
  return typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function";
}

const MIME_TYPES = {
  webm: ["video/webm;codecs=vp8,opus", "video/webm"],
  mp4: ["video/mp4"],
};

export function supportsVideoFormat(format: Exclude<VideoFormat, "auto">): boolean {
  return canRecordVideo() && MIME_TYPES[format].some(type => MediaRecorder.isTypeSupported(type));
}

function makeRecorder(stream: MediaStream, format: VideoFormat, resolution: VideoResolution): MediaRecorder {
  const videoBitsPerSecond = { small: 1_200_000, medium: 2_600_000, high: 4_500_000 }[resolution];
  const formats = format === "auto" ? [...MIME_TYPES.webm, ...MIME_TYPES.mp4] : MIME_TYPES[format];
  for (const mimeType of formats) {
    if (!MediaRecorder.isTypeSupported(mimeType)) continue;
    try {
      return new MediaRecorder(stream, { mimeType, videoBitsPerSecond });
    } catch {
      // Try another codec in the requested container.
    }
  }
  if (format !== "auto") throw new Error("這台裝置無法使用指定格式錄影，請選擇另一種格式。");
  return new MediaRecorder(stream, { videoBitsPerSecond });
}

function makeFestivalBrush(theme: string | undefined) {
  const shape = theme && FESTIVAL_BARS[theme];
  if (shape) {
    const body = new Path2D(shape.outline);
    const inlay = new Path2D(shape.inlay);
    const sheen = new Path2D(shape.highlight);
    const detail = new Path2D(shape.details);
    return (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(w / 24, h / 100);
      const gradient = ctx.createLinearGradient(0, 0, 24, 0);
      gradient.addColorStop(0, shape.enamel[0]);
      gradient.addColorStop(0.42, shape.enamel[1]);
      gradient.addColorStop(1, shape.enamel[2]);
      ctx.fillStyle = ctx.shadowBlur > 0 ? color : gradient;
      ctx.fill(body);
      ctx.fillStyle = "#fff3dc75";
      ctx.fill(sheen);
      ctx.fillStyle = shape.accent;
      ctx.fill(inlay);
      if (w >= 7 && h >= 18) {
        ctx.strokeStyle = shape.ink;
        ctx.lineWidth = 0.7;
        ctx.stroke(detail);
      }
      ctx.restore();
    };
  }
  if (theme !== "christmas") return undefined;

  return (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
    const candy = w >= 8 && h >= 14 ? new Path2D(candyCanePath(x, y, w, h)) : new Path2D();
    if (w < 8 || h < 14) candy.rect(x, y, w, h);
    ctx.save();
    ctx.clip(candy);
    ctx.fillStyle = "#fff4e4";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#c92949";
    ctx.lineWidth = 2.4;
    for (let row = -w; row < h + w; row += 7) {
      ctx.beginPath();
      ctx.moveTo(x, y + row);
      ctx.lineTo(x + w, y + row - w);
      ctx.stroke();
    }
    ctx.restore();
  };
}

function makeFramePainter(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, options: ChartOptions, seed: string) {
  const portrait = canvas.height > canvas.width;
  const width = portrait ? 720 : 1280;
  const height = portrait ? 1280 : 720;
  const panelWidth = portrait ? width - 88 : (width - 124) / 2;
  const panelHeight = portrait ? 466 : 462;
  const mode = VIEW_MODES.find(item => item.id === options.view)!.label;
  const brush = makeFestivalBrush(options.festival);
  const [chartW, chartH] = chartSize(options.view);

  return (lanes: Lane[], progress: number) => {
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    const { palette } = options;
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, width, height);
    const halo = ctx.createRadialGradient(width * 0.62, 0, 0, width * 0.62, 0, width);
    halo.addColorStop(0, palette.low + "57");
    halo.addColorStop(1, palette.background + "00");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = "left";
    ctx.fillStyle = palette.high;
    ctx.font = "700 20px system-ui, sans-serif";
    ctx.fillText("SORT ARENA   /   0.6", 44, 58);
    ctx.fillStyle = "#f7f3f5";
    ctx.font = "800 42px system-ui, sans-serif";
    ctx.fillText(portrait ? "Sorting Duel" : "Sorting Duel · " + mode, 44, 112);
    ctx.fillStyle = "#bbc2d4";
    ctx.font = "500 19px system-ui, sans-serif";
    ctx.fillText(portrait ? mode + "   /   " + seed : seed, 45, 147, width - 88);

    lanes.forEach((lane, index) => {
      const left = portrait ? 44 : 44 + index * (panelWidth + 36);
      const top = portrait ? 179 + index * (panelHeight + 28) : 177;
      const tint = index === 0 ? palette.high : palette.low;
      ctx.fillStyle = "#ffffff0d";
      ctx.strokeStyle = tint + "77";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(left, top, panelWidth, panelHeight, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f7f3f5";
      ctx.font = "750 28px system-ui, sans-serif";
      ctx.fillText(laneTitle(lane), left + 22, top + 42);
      ctx.fillStyle = lane.done ? palette.high : "#aab8cc";
      ctx.font = "600 16px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(lane.done ? "SORTED" : "SORTING", left + panelWidth - 22, top + 40);
      ctx.textAlign = "left";
      const scale = Math.min((panelWidth - 32) / chartW, (panelHeight - 127) / chartH);
      ctx.save();
      ctx.translate(left + (panelWidth - chartW * scale) / 2, top + 62);
      ctx.scale(scale, scale);
      paintRaceChart(ctx, lane, chartW, chartH, options, brush);
      ctx.restore();
      ctx.fillStyle = "#e7e8ef";
      ctx.font = "600 17px system-ui, sans-serif";
      ctx.fillText(`${lane.comparisons} cmp   /   ${lane.swaps} swaps   /   ${lane.writes} writes   /   ${lane.steps} steps`,
        left + 22, top + panelHeight - 23, panelWidth - 44);
    });

    ctx.fillStyle = "#ffffff24";
    ctx.fillRect(44, height - 58, width - 88, 5);
    ctx.fillStyle = palette.high;
    ctx.fillRect(44, height - 58, (width - 88) * progress, 5);
  };
}

function makeMatrixPainter(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  options: ChartOptions,
  entries: readonly VideoLane[],
  seed: string,
) {
  const { palette } = options;
  const portrait = canvas.height > canvas.width;
  const width = portrait ? 720 : 1280;
  const height = portrait ? 1280 : 720;
  const byAlgorithm = new Map<string, number[]>();
  entries.forEach(({ lane }, index) => {
    const indexes = byAlgorithm.get(lane.algorithm) ?? [];
    indexes.push(index);
    byAlgorithm.set(lane.algorithm, indexes);
  });
  const cards = [...byAlgorithm.values()].map(indexes => ({
    title: laneTitle(entries[indexes[0]].lane), indexes,
  }));
  const columns = Math.min(portrait ? 2 : 4, cards.length);
  const rows = Math.ceil(cards.length / columns);
  const gutter = 12;
  const x = 28;
  const top = portrait ? 114 : 101;
  const cardW = (width - x * 2 - gutter * (columns - 1)) / columns;
  const cardH = (height - top - 43 - gutter * (rows - 1)) / rows;
  const paintBar = options.view === "bars" ? makeFestivalBrush(options.festival) : undefined;

  return (lanes: Lane[], progress: number) => {
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = palette.high;
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.fillText("SORT ARENA", x, 33);
    ctx.fillStyle = "#f4f1fa";
    ctx.font = "800 30px system-ui, sans-serif";
    ctx.fillText("Comparison Grid", x, 67);
    ctx.fillStyle = "#bbc2d4";
    ctx.font = "500 13px system-ui, sans-serif";
    ctx.fillText(`${cards.length} sorts   /   ${entries.length / cards.length} input sets   /   ${seed}`, x, 88, width - 56);

    cards.forEach(({ title, indexes }, cardIndex) => {
      const left = x + cardIndex % columns * (cardW + gutter);
      const y = top + Math.floor(cardIndex / columns) * (cardH + gutter);
      ctx.fillStyle = "#ffffff10";
      ctx.strokeStyle = palette.high + "52";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(left, y, cardW, cardH, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f4f1fa";
      ctx.font = "700 18px system-ui, sans-serif";
      ctx.fillText(title, left + 12, y + 25, cardW - 24);

      const tileCols = indexes.length > 1 ? 2 : 1;
      const tileRows = Math.ceil(indexes.length / tileCols);
      const tileW = (cardW - 24 - 6 * (tileCols - 1)) / tileCols;
      const tileH = (cardH - 43 - 5 * (tileRows - 1)) / tileRows;
      indexes.forEach((index, tileIndex) => {
        const lane = lanes[index];
        const tileX = left + 12 + tileIndex % tileCols * (tileW + 6);
        const tileY = y + 34 + Math.floor(tileIndex / tileCols) * (tileH + 5);
        const chartHeight = tileH - 18;
        const scale = Math.min(tileW / 240, chartHeight / 112);
        ctx.save();
        ctx.translate(tileX + (tileW - 240 * scale) / 2, tileY + (chartHeight - 112 * scale) / 2);
        ctx.scale(scale, scale);
        paintRaceChart(ctx, lane, 240, 112, options, paintBar);
        ctx.restore();

        ctx.fillStyle = lane.done ? palette.high : "#d8dce7";
        ctx.font = "600 12px system-ui, sans-serif";
        ctx.fillText(`${entries[index].group?.short ?? ""}  ·  ${lane.steps} steps`, tileX + 2, tileY + tileH - 4, tileW - 4);
      });
    });

    ctx.fillStyle = "#ffffff29";
    ctx.fillRect(x, height - 24, width - x * 2, 4);
    ctx.fillStyle = palette.high;
    ctx.fillRect(x, height - 24, (width - x * 2) * progress, 4);
  };
}

export async function recordRace(
  entries: readonly VideoLane[],
  seed: string,
  chart: ChartOptions,
  settings: VideoSettings,
  signal: AbortSignal,
  onProgress: (progress: number) => void,
): Promise<Recording> {
  if (!canRecordVideo()) throw new Error("這個瀏覽器不支援影片生成。");
  if (document.hidden) throw new Error("請切回此頁面再生成影片。");

  if (!Number.isInteger(settings.seconds) || settings.seconds < 1 || settings.seconds > 30) {
    throw new Error("影片長度必須是 1～30 秒的整數。");
  }
  const canvas = document.createElement("canvas");
  const [wide, short] = VIDEO_RESOLUTIONS[settings.resolution];
  canvas.width = settings.portrait ? short : wide;
  canvas.height = settings.portrait ? wide : short;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("無法建立影片畫布。");

  const sound = settings.audio ? new SortAudio(true) : null;
  let stream: MediaStream | undefined;
  try {
    if (sound) {
      sound.setPreset(settings.preset);
      sound.setVolume(settings.volume);
      if (!await sound.enable()) throw new Error("無法啟用錄影音軌，可關閉影片音效後重試。");
    }
    signal.throwIfAborted();
    const lanes = entries.map(({ lane, input }) => createLane(lane.algorithm, input, lane.tape, lane.program));
    const maxSteps = Math.max(...entries.map(({ lane }) =>
      lane.tape.reduce((total, event) => total + Number(event.type === "compare" || event.type === "swap" || event.type === "write"), 0),
    ));
    const firstGroup = entries[0].group?.id;
    const audioEntries = entries.map((entry, index) => ({ entry, index }))
      .filter(({ entry }) => entry.group?.id === firstGroup).slice(0, 2);
    const pitchRanges = audioEntries.map(({ entry, index }) => ({
      index, min: Math.min(...entry.input), max: Math.max(...entry.input),
    }));
    const paint = firstGroup ? makeMatrixPainter(canvas, ctx, chart, entries, seed) : makeFramePainter(canvas, ctx, chart, seed);
    paint(lanes, 0);
    stream = canvas.captureStream(30);
    sound?.stream?.getAudioTracks().forEach(track => stream!.addTrack(track));
    const recorder = makeRecorder(stream, settings.format, settings.resolution);
    const chunks: Blob[] = [];

    return await new Promise<Recording>((resolve, reject) => {
      let frame = 0;
      let failure: unknown;
      const exportTime = settings.seconds * 1000;
      const introTime = Math.min(400, exportTime * 0.1);
      const outroTime = Math.min(850, exportTime * 0.18);
      const started = performance.now();
      const cleanup = () => {
        cancelAnimationFrame(frame);
        signal.removeEventListener("abort", abort);
        document.removeEventListener("visibilitychange", onVisibility);
      };
      const stop = (error?: unknown) => {
        failure ??= error;
        cancelAnimationFrame(frame);
        if (recorder.state !== "inactive") recorder.stop();
      };
      const abort = () => stop(signal.reason);
      const onVisibility = () => {
        if (document.hidden) stop(new Error("錄影時請保持在此分頁，然後重試。"));
      };
      recorder.ondataavailable = event => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => stop(new Error("瀏覽器未能完成影片編碼。"));
      recorder.onstop = () => {
        cleanup();
        if (failure || chunks.length === 0) {
          reject(failure ?? new Error("影片沒有錄到畫面。"));
          return;
        }
        const type = recorder.mimeType || chunks[0].type;
        resolve({ blob: new Blob(chunks, { type }), extension: type.includes("mp4") ? "mp4" : "webm" });
      };
      function draw(now: number) {
        try {
          const elapsed = now - started;
          const progress = Math.max(0, Math.min(1, (elapsed - introTime) / (exportTime - introTime - outroTime)));
          const target = Math.round(progress * maxSteps);
          const beforeFrame = sound ? lanes.slice() : null;
          for (let index = 0; index < lanes.length; index++) {
            while (!lanes[index].done && lanes[index].steps < target) {
              lanes[index] = advanceLane(lanes[index], elapsed);
            }
          }
          if (sound && beforeFrame) {
            pitchRanges.forEach(({ index, min, max }, pan) => {
              const before = beforeFrame[index], after = lanes[index];
              if (!before.done && after.done) sound.complete(after.algorithm, "both", pan);
              else if (before !== after && after.lastOperation) {
                sound.play(after.values[after.active[0]] ?? min, min, max, after.algorithm, after.lastOperation, "both", pan);
              }
            });
          }
          paint(lanes, progress);
          onProgress(Math.min(1, elapsed / exportTime));
          if (elapsed >= exportTime) stop();
          else frame = requestAnimationFrame(draw);
        } catch (error) {
          stop(error);
        }
      }

      try {
        recorder.start(250);
        signal.addEventListener("abort", abort, { once: true });
        document.addEventListener("visibilitychange", onVisibility);
        frame = requestAnimationFrame(draw);
      } catch (error) {
        cleanup();
        reject(error);
      }
    });
  } finally {
    stream?.getTracks().forEach(track => track.stop());
    sound?.dispose();
  }
}
