import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Dices, Grid3X3, Shuffle } from "lucide-react";
import { ALGORITHMS } from "./engine";
import { runCustomSort, type CustomProgram } from "./customSort";
import {
  calculateDistributionMatrix,
  createMatrixDatasets,
  MATRIX_DISTRIBUTIONS,
  matrixMetricValue,
  summarizeMatrixTape,
  type MatrixMetric,
} from "./distributionMatrix";

const METRICS: { id: MatrixMetric; label: string }[] = [
  { id: "comparisons", label: "比較次數" },
  { id: "steps", label: "總操作步數" },
];
const format = (value: number) => value.toLocaleString("en-US");

export function DistributionMatrix({ program, onGoPlayground }: {
  program: CustomProgram | null;
  onGoPlayground: () => void;
}) {
  const [size, setSize] = useState(40);
  const [seed, setSeed] = useState("HEATMAP-0.6");
  const [metric, setMetric] = useState<MatrixMetric>("comparisons");
  const [includeCustom, setIncludeCustom] = useState(false);
  const [customCells, setCustomCells] = useState<ReturnType<typeof summarizeMatrixTape>[]>([]);
  const [customBusy, setCustomBusy] = useState(false);
  const [customError, setCustomError] = useState("");
  const datasets = useMemo(() => createMatrixDatasets(size, seed), [seed, size]);
  const builtinCells = useMemo(() => calculateDistributionMatrix(size, seed), [seed, size]);

  useEffect(() => {
    if (!includeCustom || !program) {
      setCustomCells([]);
      setCustomBusy(false);
      setCustomError("");
      return;
    }
    const controller = new AbortController();
    setCustomCells([]);
    setCustomBusy(true);
    setCustomError("");
    Promise.all(datasets.map(async ({ id, input }) => {
      const { tape } = await runCustomSort(program.code, input, controller.signal);
      return summarizeMatrixTape("custom", program.name, id, input, tape);
    })).then((nextCells) => {
      if (!controller.signal.aborted) setCustomCells(nextCells);
    }).catch((cause) => {
      if (!controller.signal.aborted) {
        setCustomError(cause instanceof Error ? cause.message : String(cause));
      }
    }).finally(() => {
      if (!controller.signal.aborted) setCustomBusy(false);
    });
    return () => controller.abort();
  }, [datasets, includeCustom, program]);

  const customReady = includeCustom && !!program && customCells.length === datasets.length;
  const cells = useMemo(() => customReady ? [...builtinCells, ...customCells] : builtinCells,
    [builtinCells, customCells, customReady]);
  const rows = [
    ...Object.entries(ALGORITHMS).filter(([id]) => id !== "custom").map(([id, algorithm]) => ({
      id,
      name: algorithm.name,
      chinese: algorithm.chinese,
    })),
    ...(customReady && program ? [{ id: "custom", name: program.name, chinese: "自訂演算法" }] : []),
  ];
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
        <strong className="matrix-total">{rows.length} × 4 <span>{rows.length * 4} 組比較</span></strong>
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

      <section className="matrix-custom-option" aria-label="自訂排序比較">
        <label>
          <input type="checkbox" checked={includeCustom} disabled={!program || customBusy}
            onChange={(event) => setIncludeCustom(event.target.checked)} />
          加入自訂排序{program ? `：${program.name}` : ""}
        </label>
        {!program ? (
          <button type="button" className="text-button" onClick={onGoPlayground}>前往 Playground 驗證排序法</button>
        ) : customBusy ? (
          <span role="status">正在用四組資料驗證並執行「{program.name}」…</span>
        ) : customError ? (
          <span className="matrix-custom-error" role="alert">自訂排序未能通過四組資料：{customError}</span>
        ) : (
          <span>{includeCustom ? "已納入 4 組比較" : "此排序已在 Playground 驗證，可選擇加入矩陣"}</span>
        )}
      </section>

      <section className="distribution-winners" aria-label="各分布最佳結果">
        {columns.map(({ distribution, best, winners }) => (
          <article key={distribution.id}>
            <span>{distribution.label}</span>
            <strong>{winners.map((cell) => cell.algorithmName).join(" / ")}</strong>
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
            {rows.map((algorithm) => (
              <tr key={algorithm.id}>
                <th scope="row">
                  <span>{algorithm.name}</span>
                  <small>{algorithm.chinese}</small>
                </th>
                {columns.map(({ distribution, best, worst, winners }) => {
                  const cell = byCell.get(`${algorithm.id}:${distribution.id}`)!;
                  const score = matrixMetricValue(cell, metric);
                  const ratio = worst === best ? 0 : (score - best) / (worst - best);
                  const hue = 146 - ratio * 142;
                  const isBest = score === best;
                  return (
                    <td key={distribution.id}>
                      <div
                        className={`heat-cell ${isBest ? "best" : ""}`}
                        data-algorithm={algorithm.id}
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
                        {isBest && <small className="heat-best-label">{winners.length === 1 ? "最佳" : "並列最佳"}</small>}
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
