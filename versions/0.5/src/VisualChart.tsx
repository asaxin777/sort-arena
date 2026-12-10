import { useLayoutEffect, useRef } from "react";
import type { Lane } from "./player";
import { chartSize, paintRaceChart, VIEW_MODES, type ChartOptions } from "./visuals";

export function VisualChart({ lane, title, options }: { lane: Lane; title: string; options: ChartOptions }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, height] = chartSize(options.view);
  const mode = VIEW_MODES.find(item => item.id === options.view)!;
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx) paintRaceChart(ctx, lane, width, height, options);
  }, [height, lane, options, width]);

  return (
    <div className="visual-chart">
      <canvas
        ref={canvas}
        width={width}
        height={height}
        role="img"
        aria-label={`${title} ${mode.label}視覺化，${lane.values.length} 個元素${lane.done ? "，已完成排序" : ""}`}
        data-view={options.view}
        data-values={lane.values.join(",")}
      />
      <div className="visual-chart-key">
        {options.view === "photo" && !options.photo ? "圖片載入中…" : mode.note}
      </div>
    </div>
  );
}
