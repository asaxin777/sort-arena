import { useEffect, useMemo, useState } from "react";
import { Dices, Grid3X3, Shuffle } from "lucide-react";
import { translateSortError, useLanguage } from "./language";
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
const GRADES = ["佳", "優", "中", "差", "弱"] as const;
const format = (value: number) => value.toLocaleString("en-US");

export function DistributionMatrix({ program, onGoPlayground }: {
  program: CustomProgram | null;
  onGoPlayground: () => void;
}) {
  const { t, language } = useLanguage();
  const gradeText = (grade: string) => grade === "中" && (language === "en" || language === "hi") ? "C" : t(grade);
  const [settingsOpen, setSettingsOpen] = useState(() => !window.matchMedia("(max-width: 680px)").matches);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 680px)");
    const resize = () => setSettingsOpen(!media.matches);
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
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
    <section className="distribution-overview" aria-label={t("演算法資料分布比較矩陣")}>
      <header className="distribution-overview-heading">
        <div>
          <span className="section-kicker"><span className="live-dot" /> {t("DISTRIBUTION PERFORMANCE MAP")}</span>
          <h1><Grid3X3 size={22} /> {t("演算法 × 資料分布")}</h1>
          <p>{t("同一份輸入分別交給八種排序法；依每種資料分布比較相對操作量。")}</p>
        </div>
        <strong className="matrix-total">{rows.length} × 4 <span>{rows.length * 4} {t("組比較")}</span></strong>
      </header>

      <details className="distribution-options" open={settingsOpen} onToggle={event => setSettingsOpen(event.currentTarget.open)}>
      <summary>{t("矩陣設定")}</summary>
      <section className="distribution-matrix-controls" aria-label={t("矩陣設定")}>
        <label>{t("熱力圖指標")}
          <select aria-label={t("熱力圖指標")} value={metric} onChange={(event) => setMetric(event.target.value as MatrixMetric)}>
            {METRICS.map((option) => <option key={option.id} value={option.id}>{t(option.label)}</option>)}
          </select>
        </label>
        <label>{t("元素數量")}
          <select aria-label={t("矩陣元素數量")} value={size} onChange={(event) => setSize(Number(event.target.value))}>
            {[16, 24, 32, 40, 48, 64, 80, 100].map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <div className="matrix-seed">
          <span>{t("資料 Seed")}</span>
          <code>{seed}</code>
        </div>
        <button className="secondary-button" type="button" onClick={reshuffle}>
          <Shuffle size={14} /> {t("換一組 Seed")}
        </button>
      </section>

      <section className="matrix-custom-option" aria-label={t("自訂排序比較")}>
        <label>
          <input type="checkbox" checked={includeCustom} disabled={!program || customBusy}
            onChange={(event) => setIncludeCustom(event.target.checked)} />
          {program ? t("加入自訂排序：{name}", { name: program.name }) : t("加入自訂排序")}
        </label>
        {!program ? (
          <button type="button" className="text-button" onClick={onGoPlayground}>{t("前往 Playground 驗證排序法")}</button>
        ) : customBusy ? (
          <span role="status">{t("正在用四組資料驗證並執行「{name}」…", { name: program.name })}</span>
        ) : customError ? (
          <span className="matrix-custom-error" role="alert">{t("自訂排序未能通過四組資料：{error}", { error: translateSortError(customError, t) })}</span>
        ) : (
          <span>{t(includeCustom ? "已納入 4 組比較" : "此排序已在 Playground 驗證，可選擇加入矩陣")}</span>
        )}
      </section>

      </details>

      <section className="distribution-winners" aria-label={t("各分布最佳結果")}>
        {columns.map(({ distribution, best, winners }) => (
          <article key={distribution.id}>
            <span>{t(distribution.label)}</span>
            <strong>{winners.map((cell) => cell.algorithmName).join(" / ")}</strong>
            <small>{format(best)} {t(metric === "comparisons" ? "次比較" : "步")}</small>
          </article>
        ))}
      </section>

      <div className="distribution-heatmap-scroll" role="region" aria-label={t("排序演算法熱力圖，可水平捲動")}>
        <table className="distribution-heatmap">
          <caption>{t("{count} 個元素", { count: size })} · {t("資料 Seed")} {seed}</caption>
          <thead>
            <tr>
              <th scope="col">{t("排序演算法")}</th>
              {columns.map(({ distribution }) => (
                <th scope="col" key={distribution.id}>{t(distribution.label)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((algorithm) => (
              <tr key={algorithm.id}>
                <th scope="row">
                  <span>{algorithm.name}</span>
                  {(language !== "en" || algorithm.id === "custom") && <small>{t(algorithm.chinese)}</small>}
                </th>
                {columns.map(({ distribution, best, worst, winners }) => {
                  const cell = byCell.get(`${algorithm.id}:${distribution.id}`)!;
                  const score = matrixMetricValue(cell, metric);
                  const ratio = worst === best ? 0 : (score - best) / (worst - best);
                  const gradeIndex = Math.min(4, Math.floor(ratio * 5));
                  const grade = GRADES[gradeIndex];
                  const isBest = score === best;
                  return (
                    <td key={distribution.id}>
                      <div
                        className={`heat-cell ${isBest ? "best" : ""}`}
                        data-algorithm={algorithm.id}
                        data-distribution={distribution.id}
                        data-best={isBest}
                        data-score={score}
                        data-grade={gradeIndex}
                        aria-label={`${algorithm.name}，${t(distribution.label)}，${format(score)} ${t(metric === "comparisons" ? "次比較" : "步")}`}
                        title={`${format(score)} · ${gradeText(grade)}${isBest ? " · " + t(winners.length === 1 ? "最佳" : "並列最佳") : ""}`}
                      >
                        <div className="heat-score">
                          <strong>{format(score)}</strong>
                          <small className={isBest ? "heat-grade heat-best-label" : "heat-grade"}>{gradeText(grade)}</small>
                        </div>
                        <span>{t("比較")} {format(cell.comparisons)}</span>
                        <span>{t("移動")} {format(cell.moves)}</span>
                        {cell.writes > 0 && <span>{t("寫入")} {format(cell.writes)}</span>}
                        {isBest && <span className="heat-winner-text">{t(winners.length === 1 ? "最佳" : "並列最佳")}</span>}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grade-legend" aria-label={t("評價圖例")}>
        {GRADES.map((grade, index) => <span key={grade} data-grade={index}>{gradeText(grade)}</span>)}
        <small>{t("同欄操作量由少到多")}</small>
      </div>
      <footer className="distribution-matrix-note">
        <Dices size={16} />
        <p>
          {t("四種分布各自共享相同輸入，使用固定 Seed 可重現。熱度只在同一欄比較；「比較次數」不計資料移動，「總操作步數」＝比較＋交換＋寫入。 這些數字描述視覺化操作量，不是實際執行時間；Quick Sort 使用末端 pivot，單次 Seed 也不代表普遍表現。")}
        </p>
      </footer>
    </section>
  );
}
