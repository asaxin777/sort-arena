import { ALGORITHMS } from "./engine";
import { SortAudio, type SoundPreset } from "./audio";
import { createLane, advanceLane, type Lane } from "./player";
import { candyCanePath, FESTIVAL_BARS } from "./themeArt";
import { chartSize, paintRaceChart, VIEW_MODES, type ChartOptions } from "./visuals";

export type VideoSettings = {
  seconds: number;
  portrait: boolean;
  audio: boolean;
  preset: SoundPreset;
  volume: number;
};

type Recording = { blob: Blob; extension: "mp4" | "webm" };

export function canRecordVideo(): boolean {
  return typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function";
}

function makeRecorder(stream: MediaStream): MediaRecorder {
  const formats = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
  for (const mimeType of formats) {
    if (!MediaRecorder.isTypeSupported(mimeType)) continue;
    try {
      return new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 });
    } catch {
      // Try the next container if this encoder is unavailable on the device.
    }
  }
  return new MediaRecorder(stream, { videoBitsPerSecond: 4_500_000 });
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
  const { width, height } = canvas;
  const portrait = height > width;
  const panelWidth = portrait ? width - 88 : (width - 124) / 2;
  const panelHeight = portrait ? 466 : 462;
  const mode = VIEW_MODES.find(item => item.id === options.view)!.label;
  const brush = makeFestivalBrush(options.festival);
  const [chartW, chartH] = chartSize(options.view);

  return (lanes: [Lane, Lane], progress: number) => {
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
    ctx.fillText("SORT ARENA   /   0.4", 44, 58);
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
      ctx.fillText(ALGORITHMS[lane.algorithm].name, left + 22, top + 42);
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

export async function recordRace(
  input: number[],
  previous: [Lane, Lane],
  seed: string,
  chart: ChartOptions,
  settings: VideoSettings,
  signal: AbortSignal,
  onProgress: (progress: number) => void,
): Promise<Recording> {
  if (!canRecordVideo()) throw new Error("這個瀏覽器不支援影片生成。");
  if (document.hidden) throw new Error("請切回此頁面再生成影片。");

  const canvas = document.createElement("canvas");
  canvas.width = settings.portrait ? 720 : 1280;
  canvas.height = settings.portrait ? 1280 : 720;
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
    const lanes: [Lane, Lane] = [
      createLane(previous[0].algorithm, input, previous[0].tape),
      createLane(previous[1].algorithm, input, previous[1].tape),
    ];
    const maxSteps = Math.max(...previous.map(lane =>
      lane.tape.reduce((total, event) => total + Number(event.type === "compare" || event.type === "swap" || event.type === "write"), 0),
    ));
    const min = Math.min(...input);
    const max = Math.max(...input);
    const paint = makeFramePainter(canvas, ctx, chart, seed);
    paint(lanes, 0);
    stream = canvas.captureStream(30);
    sound?.stream?.getAudioTracks().forEach(track => stream!.addTrack(track));
    const recorder = makeRecorder(stream);
    const chunks: Blob[] = [];

    return await new Promise<Recording>((resolve, reject) => {
      let frame = 0;
      let failure: unknown;
      const exportTime = settings.seconds * 1000;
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
          const progress = Math.max(0, Math.min(1, (elapsed - 400) / (exportTime - 1250)));
          const target = Math.round(progress * maxSteps);
          for (const index of [0, 1] as const) {
            const before = lanes[index];
            while (!lanes[index].done && lanes[index].steps < target) {
              lanes[index] = advanceLane(lanes[index], elapsed);
            }
            const after = lanes[index];
            if (!before.done && after.done) sound?.complete(after.algorithm, "both", index);
            else if (before !== after && after.lastOperation) {
              sound?.play(after.values[after.active[0]] ?? min, min, max, after.algorithm, after.lastOperation, "both", index);
            }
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
