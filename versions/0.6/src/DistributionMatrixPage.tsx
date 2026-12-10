import { useMemo, useState, type CSSProperties } from "react";
import { Dices, Grid3X3, Shuffle } from "lucide-react";
import { ALGORITHMS } from "./engine";
import {
  calculateDistributionMatrix,
  MATRIX_DISTRIBUTIONS,
  matrixMetricValue,
  type MatrixMetric,
} from "./distributionMatrix";

const METRICS: { id: MatrixMetric; label: string }[] = [
  { id: "comparisons", label: "比較次數" },
  { id: "steps", label: "總操作步數" },
];
const format = (value: number) => value.toLocaleString("en-US");

export function DistributionMatrix() {
  const [size, setSize] = useState(40);
  const [seed, setSeed] = useState("HEATMAP-0.6");
  const [metric, setMetric] = useState<MatrixMetric>("comparisons");
  const cells = useMemo(() => calculateDistributionMatrix(size, seed), [seed, size]);
  const byCell = new Map(cells.map((cell) => [`${cell.algorithm}:${cell.distribution}`, cell]));
  const columns = MATRIX_DISTRIBUTIONS.map((distribution) => {
    const column = cells.filter((cell) => cell.distribution === distribution.id);
    const scores = column.map((cell) => matrixMetricValue(cell, metric));
    const best = Math.min(...scores);
    const worst = Math.max(...scores);
    return { distribution, best, worst, winners: column.filter((cell) => matrixMetricValue(cell, metric) === best) };
  });

  function reshuffle() {
    const next = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase();
    setSeed(`HEATMAP-${next}`);
  }

  return (
    <section className="distribution-overview" aria-label="演算法資料分布比較矩陣">
      <header className="distribution-overview-heading">
        <div>
          <span className="section-kicker"><span className="live-dot" /> DISTRIBUTION PERFORMANCE MAP</span>
          <h1><Grid3X3 size={22} /> 演算法 × 資料分布</h1>
          <p>同一份輸入分別交給八種排序法；依每種資料分布比較相對操作量。</p>
        </div>
        <strong className="matrix-total">8 × 4 <span>32 組比較</span></strong>
      </header>

      <section className="distribution-matrix-controls" aria-label="矩陣設定">
        <label>熱力圖指標
          <select aria-label="熱力圖指標" value={metric} onChange={(event) => setMetric(event.target.value as MatrixMetric)}>
            {METRICS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
        </label>
        <label>元素數量
          <select aria-label="矩陣元素數量" value={size} onChange={(event) => setSize(Number(event.target.value))}>
            {[16, 24, 32, 40, 48, 64, 80, 100].map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <div className="matrix-seed">
          <span>資料 Seed</span>
          <code>{seed}</code>
        </div>
        <button className="secondary-button" type="button" onClick={reshuffle}>
          <Shuffle size={14} /> 換一組 Seed
        </button>
      </section>

      <section className="distribution-winners" aria-label="各分布最佳結果">
        {columns.map(({ distribution, best, winners }) => (
          <article key={distribution.id}>
            <span>{distribution.label}</span>
            <strong>{winners.map((cell) => ALGORITHMS[cell.algorithm].name).join(" / ")}</strong>
            <small>{format(best)} {metric === "comparisons" ? "次比較" : "步"}</small>
          </article>
        ))}
      </section>

      <div className="distribution-heatmap-scroll" role="region" aria-label="排序演算法熱力圖，可水平捲動">
        <table className="distribution-heatmap">
          <caption>{size} 個元素 · Seed {seed} · 數值越低代表此指標的操作較少</caption>
          <thead>
            <tr>
              <th scope="col">排序演算法</th>
              {columns.map(({ distribution }) => (
                <th scope="col" key={distribution.id}>{distribution.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.entries(ALGORITHMS).filter(([id]) => id !== "custom").map(([id, algorithm]) => (
              <tr key={id}>
                <th scope="row">
                  <span>{algorithm.name}</span>
                  <small>{algorithm.chinese}</small>
                </th>
                {columns.map(({ distribution, best, worst }) => {
                  const cell = byCell.get(`${id}:${distribution.id}`)!;
                  const score = matrixMetricValue(cell, metric);
                  const ratio = worst === best ? 0 : (score - best) / (worst - best);
                  const hue = 146 - ratio * 142;
                  const isBest = score === best;
                  return (
                    <td key={distribution.id}>
                      <div
                        className={`heat-cell ${isBest ? "best" : ""}`}
                        data-algorithm={id}
                        data-distribution={distribution.id}
                        data-best={isBest}
                        data-score={score}
                        aria-label={`${algorithm.name}，${distribution.label}，${format(score)} ${metric === "comparisons" ? "次比較" : "步"}`}
                        style={{ "--heat-hue": hue } as CSSProperties}
                      >
                        <strong>{format(score)}</strong>
                        <span>比較 {format(cell.comparisons)}</span>
                        <span>移動 {format(cell.moves)}</span>
                        {cell.writes > 0 && <span>寫入 {format(cell.writes)}</span>}
                        {isBest && <small>{columns.find((column) => column.distribution.id === distribution.id)?.winners.length === 1 ? "本欄最佳" : "並列最佳"}</small>}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <footer className="distribution-matrix-note">
        <Dices size={16} />
        <p>
          四種分布各自共享相同輸入，使用固定 Seed 可重現。熱度只在同一欄比較；「比較次數」不計資料移動，「總操作步數」＝比較＋交換＋寫入。
          這些數字描述視覺化操作量，不是實際執行時間；Quick Sort 使用末端 pivot，單次 Seed 也不代表普遍表現。
        </p>
        <div className="heat-legend" aria-label="熱度圖例：綠色較少，紅色較多">
          <span>較少</span><i /><span>較多</span>
        </div>
      </footer>
    </section>
  );
}
