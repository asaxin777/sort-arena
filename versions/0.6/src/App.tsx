import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  ArrowDownUp,
  ArrowRight,
  AudioLines,
  BookOpen,
  Check,
  ChevronDown,
  Code2,
  Dices,
  Download,
  FlaskConical,
  Gauge,
  GitCompareArrows,
  Grid3X3,
  Info,
  Keyboard,
  Layers3,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SkipForward,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { ALGORITHMS, ALGORITHM_IDS, generateData, parseCustomData, PSEUDOCODE, shuffledRanks, type SortEvent } from "./engine";
import type { Algorithm, Distribution } from "./engine";
import { advanceLane, createLane, seekLane, laneTitle } from "./player";
import type { Lane } from "./player";
import { candyCanePath, FESTIVAL_BARS, ThemeBackdrop, ThemeEmblem } from "./themeArt";
import { VisualChart } from "./VisualChart";
import { VisualControls } from "./VisualControls";
import { MultiArena } from "./MultiArena";
import { DistributionMatrix } from "./DistributionMatrixPage";
import { BattleVideoButton } from "./BattleVideoButton";
import { Playground } from "./Playground";
import { VersionUpdates } from "./VersionUpdates";
import { LANGUAGES, describeLaneOperation, translateSortError, useLanguage, type Language } from "./language";
import { readCustomProgram, runCustomSort, type CustomProgram } from "./customSort";
import { VideoStudio } from "./VideoStudio";
import { CANVAS_PIVOT_COLOR, decodePhoto, PALETTES, parsePalette, type ChartOptions, type Palette as ChartPalette, type PaletteMode, type ViewMode } from "./visuals";
import { DEFAULT_SOUND_VOLUME, MAX_SOUND_VOLUME, SOUND_PRESETS, SortAudio, type SoundPreset } from "./audio";

type Status = "idle" | "running" | "paused" | "completed";
type Source = "both" | Algorithm;
type Prediction = Algorithm | "tie";
type DataMode = Distribution | "sorted";
const THEME_GROUPS = [
  {
    label: "色彩主題",
    options: [
      { id: "classic", label: "薄荷實驗室" },
      { id: "coral", label: "珊瑚日落" },
      { id: "ocean", label: "深海玻璃" },
      { id: "aurora", label: "極光夜空" },
    ],
  },
  {
    label: "世界節慶",
    options: [
      { id: "lunar-new-year", label: "農曆新年 · 燈籠" },
      { id: "hanami", label: "日本花見 · 櫻吹雪" },
      { id: "diwali", label: "排燈節 · 光之盛典" },
      { id: "holi", label: "侯麗節 · 彩粉" },
      { id: "mid-autumn", label: "中秋節 · 月色" },
      { id: "new-year", label: "元旦跨年 · 煙火" },
      { id: "christmas", label: "聖誕節 · 星光飛雪" },
      { id: "halloween", label: "萬聖節 · 南瓜夜" },
    ],
  },
] as const;
type ThemeId = (typeof THEME_GROUPS)[number]["options"][number]["id"];
const isThemeId = (value: string): value is ThemeId =>
  THEME_GROUPS.some((group) => group.options.some((option) => option.id === value));
function readPreference(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function savePreference(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The setting still works for the current visit.
  }
}

type Race = {
  lanes: [Lane, Lane];
  input: number[];
  status: Status;
  tick: number;
  elapsed: number;
  seed: string;
  distribution: string;
};
type Result = {
  lanes: [Lane, Lane];
  prediction: Prediction | null;
  reason: string;
  seed: string;
  input: number[];
  distribution: string;
};

const MODES: Record<DataMode, string> = {
  random: "隨機分布",
  nearly: "接近排序",
  reversed: "完全反向",
  duplicates: "大量重複值",
  sorted: "已排序",
};
const STATUS: Record<Status, string> = {
  idle: "準備就緒",
  running: "競賽進行中",
  paused: "已暫停",
  completed: "競賽完成",
};
const format = (n: number) => n.toLocaleString("en-US");
const duration = (n: number | null) => `${((n ?? 0) / 1000).toFixed(1)}s`;
const makeRace = (
  input: number[],
  seed: string,
  distribution: string,
  algorithms: [Algorithm, Algorithm] = ["quick", "bubble"],
  custom?: { tape: SortEvent[]; program: CustomProgram },
): Race => ({
  input,
  seed,
  distribution,
  lanes: [
    createLane(algorithms[0], input, algorithms[0] === "custom" ? custom?.tape : undefined,
      algorithms[0] === "custom" ? custom?.program : undefined),
    createLane(algorithms[1], input, algorithms[1] === "custom" ? custom?.tape : undefined,
      algorithms[1] === "custom" ? custom?.program : undefined),
  ],
  status: "idle",
  tick: 0,
  elapsed: 0,
});
const INITIAL = generateData(30, "random", "ARENA-2026");

const BAR_MOTIFS: Partial<Record<ThemeId, string>> = {
  coral: "M0 3 Q3 0 6 3 T12 3 M0 9 Q3 6 6 9 T12 9",
  ocean: "M0 4 Q3 1 6 4 T12 4 M0 9 Q3 6 6 9 T12 9",
  aurora: "M-3 12 Q2 1 10 0 M3 13 Q7 6 15 4",
  christmas: "M-3 3 L3 -3 M0 12 L12 0 M9 15 L15 9",
};
const ARENA_LEGEND = [
  { state: "normal", label: "待排序" },
  { state: "active", label: "正在比較／交換" },
  { state: "pivot", label: "樞紐值" },
  { state: "sorted", label: "已就位" },
] as const;

function themedBarArtwork(theme: ThemeId, patternId: string) {
  const motif = BAR_MOTIFS[theme];
  const shape = FESTIVAL_BARS[theme];
  const enamel = shape?.enamel ?? (theme === "christmas" ? ["#cfacb5", "#fff7e4", "#e3bfce"] : null);
  const enamelId = `${patternId}-enamel`;
  const powderGloss = theme === "holi";
  const style = enamel ? { "--bar-enamel": `url(#${enamelId})`, "--bar-trim": shape?.trim } as CSSProperties : undefined;
  const definitions = (motif || enamel || powderGloss) && (
    <defs>
      {motif && (
        <pattern id={patternId} width="12" height="12" patternUnits="userSpaceOnUse">
          <path className="bar-motif" d={motif} />
        </pattern>
      )}
      {enamel && (
        <linearGradient id={enamelId}>
          <stop offset="0" stopColor={enamel[0]} />
          <stop offset=".33" stopColor={enamel[1]} />
          <stop offset=".62" stopColor={enamel[1]} />
          <stop offset="1" stopColor={enamel[2]} />
        </linearGradient>
      )}
      {powderGloss && (
        <linearGradient id={enamelId} x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".43" />
          <stop offset=".45" stopColor="#fff" stopOpacity=".05" />
          <stop offset="1" stopColor="#24132e" stopOpacity=".35" />
        </linearGradient>
      )}
    </defs>
  );

  function draw(x: number, y: number, width: number, height: number, rx: number) {
    const geometry = { x, y, width, height, rx };
    const cane = theme === "christmas" && width >= 8 && height >= 14
      ? candyCanePath(x, y, width, height)
      : null;
    return (
      <>
        {cane ? (
          <path className="bar-fill" d={cane} />
        ) : shape ? (
          <svg x={x} y={y} width={width} height={height}
            viewBox="0 0 24 100" preserveAspectRatio="none" className="festival-bar">
            <path className="bar-fill" d={shape.outline} />
            {height >= 8 && (
              <>
                <path className="bar-sheen" d={shape.highlight} />
                <path className="bar-inlay" d={shape.inlay} fill={shape.accent} />
                {width >= 7 && height >= 17 && (
                  <path className="bar-detail" d={shape.details} stroke={shape.ink} />
                )}
              </>
            )}
          </svg>
        ) : (
          <rect className="bar-fill" {...geometry} />
        )}
        {motif && (cane ? (
          <path className="bar-pattern" d={cane} fill={`url(#${patternId})`} />
        ) : (
          <rect className="bar-pattern" {...geometry} fill={`url(#${patternId})`} />
        ))}
        {powderGloss && <rect className="bar-sheen" {...geometry} fill={`url(#${enamelId})`} />}
      </>
    );
  }

  return { style, definitions, draw };
}

function ArenaLegendMarker({ state, theme, palette }: {
  state: (typeof ARENA_LEGEND)[number]["state"];
  theme?: ThemeId;
  palette: ChartPalette;
}) {
  const id = useId();
  const art = theme ? themedBarArtwork(theme, id) : null;
  return (
    <svg className={`legend-marker legend-${state}`} viewBox="0 0 16 25"
      aria-hidden="true" focusable="false" style={art?.style}>
      {art ? art.definitions : (
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop offset="0" stopColor={palette.high} />
            <stop offset="1" stopColor={palette.low} />
          </linearGradient>
        </defs>
      )}
      <g className={art ? `bar-group ${state}` : undefined} data-powder={theme === "holi" ? 0 : undefined}>
        {art ? art.draw(3, 4, 10, 17, 1.5) : (
          <rect x="3" y="4" width="10" height="17" rx="1.5"
            fill={state === "active" ? palette.active : state === "pivot" ? CANVAS_PIVOT_COLOR : `url(#${id})`}
            stroke={state === "sorted" ? "#ffffffa0" : undefined} />
        )}
        {state === "pivot" && <path className="pivot-marker" d="M5 0H11L8 3Z" />}
        {state === "sorted" && <line className="sorted-marker" x1="4" x2="12" y1="24" y2="24" />}
      </g>
    </svg>
  );
}

function LanePanel({
  theme,
  chart,
  lane,
  status,
  index,
  elapsed,
  replay,
  originalTime,
}: {
  theme: ThemeId;
  chart: ChartOptions;
  lane: Lane;
  status: Status;
  index: number;
  elapsed: number;
  replay: boolean;
  originalTime?: number | null;
}) {
  const barId = useId();
  const art = themedBarArtwork(theme, barId);
  const [showCode, setShowCode] = useState(false);
  const info = ALGORITHMS[lane.algorithm];
  const quick = lane.algorithm === "quick";
  const [hover, setHover] = useState<number | null>(null);
  const n = lane.values.length;
  const max = Math.max(...lane.values, 1);
  const { t, language } = useLanguage();
  const title = laneTitle(lane);
  const stateText = t(lane.done ? "已完成" : replay ? "回放中" : STATUS[status]);
  return (
    <section
      className={`lane ${lane.algorithm}`}
      aria-label={t("{title} 競賽面板", { title })}
    >
      <div className="lane-heading">
        <div className="lane-title">
          <span className="team-icon">
            {quick ? <Shuffle size={19} /> : <ArrowDownUp size={19} />}
          </span>
          <div>
            <div className="lane-eyebrow">{t("演算法 {number}", { number: `0${index + 1}` })}</div>
            <h2>
              {title}
              {language !== "en" && <span>{t(info.chinese)}</span>}
            </h2>
          </div>
        </div>
        <span className={`lane-status ${lane.done ? "done" : ""}`}>
          <span className="status-dot" />
          {stateText}
        </span>
      </div>
      <div className="lane-subtitle">
        <span>
          {t(info.summary)}
        </span>
        <span className="complexity">{t(info.complexity)}</span>
      </div>
      {chart.view !== "bars" || !chart.festival ? <VisualChart lane={lane} title={title} options={chart} /> : (
      <div className="chart-wrap">
        <div className="chart-scale">
          <span>{max}</span>
          <span>{Math.round(max / 2)}</span>
          <span>0</span>
        </div>
        <svg
          className="bar-chart"
          style={art.style}
          viewBox="0 0 600 250"
          preserveAspectRatio="none"
          role="img"
          aria-label={t("{title} 長條圖，{count} 個元素{status}", { title, count: n, status: lane.done ? t("，已完成排序") : "" })}
          onMouseLeave={() => setHover(null)}
        >
          <title>{`${title}：${lane.values.join(", ")}`}</title>
          {art.definitions}
          {[20, 120, 220].map((y) => (
            <line key={y} x1="0" x2="600" y1={y} y2={y} className="grid-line" />
          ))}
          {lane.values.map((value, i) => {
            const width = 600 / n;
            const height = Math.max(3, (value / max) * 192);
            const x = i * width + Math.min(2, width * 0.15);
            const y = 220 - height;
            const barWidth = Math.max(1, width - Math.min(4, width * 0.3));
            const active = lane.active.includes(i) && !lane.done;
            const sorted = lane.sorted.includes(i);
            const pivot = lane.pivot === i && !lane.done;
            const outside =
              lane.range && (i < lane.range[0] || i > lane.range[1]) && !sorted;
            return (
              <g
                key={i}
                className={`bar-group ${active ? "active" : ""} ${sorted ? "sorted" : ""} ${pivot ? "pivot" : ""} ${outside ? "outside" : ""}`}
                data-powder={theme === "holi" ? i % 3 : undefined}
                onMouseEnter={() => setHover(i)}
              >
                <title>{`${t("索引 {index}：{value}", { index: i, value })}${pivot ? " (pivot)" : ""}${sorted ? ` (${t("已就位")})` : ""}${active ? ` (${t("操作中")})` : ""}`}</title>
                {art.draw(x, y, barWidth, height, Math.min(2, width / 5))}
                {pivot && (
                  <path
                    className="pivot-marker"
                    d={`M${i * width + width / 2} ${210 - height} l-3 -5 h6 z`}
                  />
                )}
                {sorted && (
                  <line
                    className="sorted-marker"
                    x1={i * width + width * 0.3}
                    x2={i * width + width * 0.7}
                    y1={224}
                    y2={224}
                  />
                )}
                {n <= 35 && (
                  <text x={i * width + width / 2} y="242" textAnchor="middle">
                    {value}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        <div className="chart-hover">
          {hover !== null
            ? t("索引 {index} → 數值 {value}", { index: hover, value: lane.values[hover] })
            : `${t("{count} 個元素", { count: n })} · ${t(lane.done ? "所有元素已就位" : "將游標移至長條查看數值")}`}
        </div>
      </div>
      )}
      <div className="lane-stats">
        <div>
          <span>
            <GitCompareArrows size={13} />
            {t("比較次數")}
          </span>
          <strong data-testid={`${lane.algorithm}-comparisons`}>
            {format(lane.comparisons)}
          </strong>
        </div>
        <div>
          <span>
            <ArrowDownUp size={13} />
            {t("交換次數")}
          </span>
          <strong data-testid={`${lane.algorithm}-swaps`}>
            {format(lane.swaps)}
          </strong>
        </div>
        <div>
          <span>
            <Code2 size={13} />
            {t("寫入次數")}
          </span>
          <strong data-testid={`${lane.algorithm}-writes`}>
            {format(lane.writes)}
          </strong>
        </div>
        <div>
          <span>
            <Layers3 size={13} />
            {t("操作步數")}
          </span>
          <strong data-testid={`${lane.algorithm}-steps`}>
            {format(lane.steps)}
          </strong>
        </div>
        <div>
          <span>
            <Gauge size={13} />
            {t(replay ? "原播放時間" : "播放時間")}
          </span>
          <strong className="time">
            {duration(
              replay ? (originalTime ?? null) : (lane.finishedAt ?? elapsed),
            )}
          </strong>
        </div>
      </div>
      <div className="step-caption">
        <span className="caption-indicator">
          {lane.done ? <Check size={14} /> : <ArrowRight size={14} />}
        </span>
        <p>
          {status === "idle"
            ? t("舞台已準備好。按下「開始競賽」，觀察每一步。")
            : language === "zh-TW" ? lane.message : describeLaneOperation(lane, t)}
        </p>
      </div>
      <button
        className="code-toggle"
        onClick={() => setShowCode(!showCode)}
        aria-expanded={showCode}
      >
        <Code2 size={14} />
        {t(lane.program
          ? showCode ? "收起程式碼" : "展開程式碼"
          : showCode ? "收起虛擬碼" : "展開虛擬碼")}
        <ChevronDown size={14} className={showCode ? "rotated" : ""} />
      </button>
      {showCode && (
        <ol className="pseudocode">
          {(lane.program?.code.split("\n") ?? PSEUDOCODE[lane.algorithm]).map((code, i) => (
            <li
              key={i}
              className={i === lane.line && status !== "idle" ? "current" : ""}
            >
              <span>{i + 1}</span>
              <code>{code}</code>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function LearningNotes() {
  const { t, language } = useLanguage();
  const [expanded, setExpanded] = useState<Partial<Record<(typeof ALGORITHM_IDS)[number], boolean>>>({});

  return (
    <div className="learning-page">
      <div className="section-kicker">
        <BookOpen size={15} /> {t("THE FIELD GUIDE")}
      </div>
      <h1>{t("從一步操作，理解排序策略。")}</h1>
      <p className="learning-intro">
        {t("勝負只是起點。試著改變資料分布，觀察不同策略如何安排元素。")}
      </p>
      <div className="learning-grid">
        {ALGORITHM_IDS.map((id, index) => {
          const algorithm = ALGORITHMS[id];
          return (
            <article className="learning-card" key={id}>
              <span className={`learn-number ${index % 2 ? "coral" : ""}`}>
                {String(index + 1).padStart(2, "0")} / {t("SORTING STRATEGY")}
              </span>
              <h2>{algorithm.name}{language !== "en" && ` ${t(algorithm.chinese)}`}</h2>
              <p>{t(algorithm.summary)}</p>
              <dl>
                <div>
                  <dt>{t("時間複雜度")}</dt>
                  <dd>{t(algorithm.complexity)}</dd>
                </div>
                <div>
                  <dt>{t("虛擬碼")}</dt>
                  <dd>{PSEUDOCODE[id].length} {t("個步驟")}</dd>
                </div>
              </dl>
              <button
                className="learn-code-toggle"
                type="button"
                aria-expanded={!!expanded[id]}
                onClick={() => setExpanded((current) => ({ ...current, [id]: !current[id] }))}
              >
                <Code2 size={14} />
                {t(expanded[id] ? "收起虛擬碼" : "展開虛擬碼")}
                <ChevronDown size={14} className={expanded[id] ? "rotated" : ""} />
              </button>
              {expanded[id] && (
                <ol className="pseudocode learn-pseudocode">
                  {PSEUDOCODE[id].map((line, lineIndex) => (
                    <li key={lineIndex}>
                      <span>{lineIndex + 1}</span>
                      <code>{line}</code>
                    </li>
                  ))}
                </ol>
              )}
            </article>
          );
        })}
      </div>
      <article className="rules-card">
        <Info size={21} />
        <div>
          <h3>{t("這場比賽，究竟在比什麼？")}</h3>
          <p>
            {t("兩側使用相同初始資料，每個節拍各播放一次比較、交換或寫入。比較計算元素大小比較，交換只計算不同索引，寫入計算覆寫陣列。操作步數＝比較＋交換＋寫入，標記 pivot 和已就位區域不額外計步。")}
          </p>
          <p>
            {t("播放時間包含動畫延遲並排除暫停時間。它用來觀察播放進度，不能作為程式實際執行效能的測量。")}
          </p>
        </div>
      </article>
      <div className="experiment-ideas">
        <h3>
          <FlaskConical size={18} />
          {t("三個小實驗")}
        </h3>
        <p>
          <b>01</b> {t("用相同 seed 重跑，改變速度，確認比較、交換與寫入次數不變。")}
        </p>
        <p>
          <b>02</b> {t("輸入 {array}，單步觀察 Bubble Sort 的 3 次比較與 3 次交換。", { array: "3, 2, 1" })}
        </p>
        <p>
          <b>03</b> {t("比較「隨機」「完全反向」「大量重複值」，思考 pivot 的選擇造成什麼影響。")}
        </p>
      </div>
    </div>
  );
}

export default function App() {
  const { language, setLanguage, t } = useLanguage();
  const [fontSize, setFontSize] = useState(() => {
    const value = readPreference("sort-arena-font-size");
    return value === "medium" || value === "large" ? value : "small";
  });
  const [tab, setTab] = useState<"arena" | "learn" | "playground">("arena");
  const [customProgram, setCustomProgram] = useState(() => readCustomProgram(readPreference("sort-arena-custom-sort")));
  const [preparingRace, setPreparingRace] = useState(false);
  const [customRaceError, setCustomRaceError] = useState<{ fallback: string; message: string } | null>(null);
  const prepareRequest = useRef<AbortController | null>(null);
  const [battleMode, setBattleMode] = useState<"duel" | "multi" | "matrix">("duel");
  const [race, setRace] = useState<Race>(() =>
    makeRace(INITIAL, "ARENA-2026", "隨機分布"),
  );
  const raceRef = useRef(race);
  const clock = useRef({ elapsed: 0, accumulator: 0, last: 0 });
  const helpDialog = useRef<HTMLDialogElement>(null);
  const playbackPanel = useRef<HTMLElement>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [speed, setSpeed] = useState(30);
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const [size, setSize] = useState(30);
  const [mode, setMode] = useState<DataMode>("random");
  const [seed, setSeed] = useState("ARENA-2026");
  const [customOpen, setCustomOpen] = useState(false);
  const [custom, setCustom] = useState("");
  const [error, setError] = useState("");
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [replay, setReplay] = useState(false);
  const audio = useRef<SortAudio | null>(null);
  if (!audio.current) audio.current = new SortAudio();
  const [sound, setSound] = useState(false);
  const [soundStarting, setSoundStarting] = useState(false);
  const [soundPreset, setSoundPreset] = useState<SoundPreset>(() => {
    const saved = readPreference("sort-arena-sound-preset");
    return SOUND_PRESETS.find((preset) => preset.id === saved)?.id ?? "classic";
  });
  const [soundError, setSoundError] = useState("");
  const [volume, setVolume] = useState(DEFAULT_SOUND_VOLUME);
  const [theme, setTheme] = useState<ThemeId>(() => {
    const saved = readPreference("sort-arena-theme");
    return saved && isThemeId(saved) ? saved : "classic";
  });
  const shell = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<ViewMode>("bars");
  const [themePalette, setThemePalette] = useState<ChartPalette>(PALETTES.aurora);
  const [paletteMode, setPaletteMode] = useState<PaletteMode>(() => {
    const saved = readPreference("sort-arena-palette-mode");
    return saved === "custom" || (saved && Object.hasOwn(PALETTES, saved))
      ? saved as PaletteMode : "theme";
  });
  const [customColors, setCustomColors] = useState(() => parsePalette(readPreference("sort-arena-custom-colors")));
  const [photoSide, setPhotoSide] = useState(6);
  const [demoPhoto, setDemoPhoto] = useState<HTMLImageElement | null>(null);
  const [uploadedPhoto, setUploadedPhoto] = useState<{ image: HTMLImageElement; name: string } | null>(null);
  const [photoError, setPhotoError] = useState("");
  const uploadVersion = useRef(0);
  const numericInput = useRef<Pick<Race, "input" | "seed" | "distribution"> | null>(null);
  const [videoOpen, setVideoOpen] = useState(false);
  const colorPalette = paletteMode === "theme" ? themePalette : paletteMode === "custom" ? customColors : PALETTES[paletteMode];
  const scaleMax = Math.max(1, ...race.input);
  const chart = useMemo<ChartOptions>(() => ({
    view, palette: colorPalette, photo: uploadedPhoto?.image ?? demoPhoto, photoSide, scaleMax,
    festival: paletteMode === "theme" ? theme : undefined,
  }), [colorPalette, demoPhoto, paletteMode, photoSide, scaleMax, theme, uploadedPhoto, view]);
  const legendTheme = chart.view === "bars" && chart.festival ? theme : undefined;
  const [source, setSource] = useState<Source>("both");
  const sourceRef = useRef(source);
  sourceRef.current = source;
  const [helpOpen, setHelpOpen] = useState(false);

  useLayoutEffect(() => {
    if (!shell.current) return;
    const node = shell.current;
    const readPalette = () => {
      const style = getComputedStyle(node);
      const readColor = (property: string, fallback: string) => {
        const value = style.getPropertyValue(property).trim();
        return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
      };
      setThemePalette({
        low: readColor("--orange", PALETTES.aurora.low),
        high: readColor("--green", PALETTES.aurora.high),
        active: "#ffeaa3",
        background: readColor("--theme-bg", PALETTES.aurora.background),
      });
    };
    readPalette();
    window.addEventListener("load", readPalette, { once: true });
    return () => window.removeEventListener("load", readPalette);
  }, [theme]);

  useEffect(() => {
    savePreference("sort-arena-theme", theme);
  }, [theme]);

  useEffect(() => {
    savePreference("sort-arena-palette-mode", paletteMode);
    savePreference("sort-arena-custom-colors", JSON.stringify(customColors));
  }, [paletteMode, customColors]);

  useEffect(() => {
    if (view !== "photo" || demoPhoto) return;
    let live = true;
    decodePhoto(import.meta.env.BASE_URL + "photo-demo.jpg").then(image => {
      if (live) setDemoPhoto(image);
    }).catch(() => {
      if (live) setPhotoError("示範圖片載入失敗，可以改選本機圖片。");
    });
    return () => { live = false; };
  }, [demoPhoto, view]);

  useEffect(() => {
    audio.current?.setPreset(soundPreset);
    savePreference("sort-arena-sound-preset", soundPreset);
  }, [soundPreset]);

  const commit = useCallback((next: Race) => {
    raceRef.current = next;
    setRace(next);
  }, []);
  const reset = useCallback(async (
    input?: number[], newSeed?: string, distribution?: string,
    algorithms?: [Algorithm, Algorithm], program = customProgram,
  ) => {
    prepareRequest.current?.abort();
    prepareRequest.current = null;
    setPreparingRace(false);
    setCustomRaceError(null);
    audio.current?.stop();
    const current = raceRef.current;
    const values = input ?? current.input;
    let pair: [Algorithm, Algorithm] = algorithms ?? [current.lanes[0].algorithm, current.lanes[1].algorithm];
    let custom: { tape: SortEvent[]; program: CustomProgram } | undefined;

    if (pair.includes("custom")) {
      const cached = current.lanes.find(lane => lane.program?.code === program?.code && lane.algorithm === "custom");
      if (program && cached && !input) {
        custom = { tape: cached.tape, program };
      } else {
        const request = new AbortController();
        prepareRequest.current = request;
        setPreparingRace(true);
        if (current.status === "running") commit({ ...current, status: "paused" });
        try {
          if (!program) throw new Error("請先在 Playground 加入一個自訂演算法。");
          const { tape } = await runCustomSort(program.code, values, request.signal);
          if (request.signal.aborted) return;
          custom = { tape, program };
        } catch (cause) {
          if (request.signal.aborted) return;
          const other = pair.find(id => id !== "custom");
          const fallback = ALGORITHM_IDS.find(id => id !== other)!;
          pair = pair[0] === "custom" ? [fallback, pair[1]] : [pair[0], fallback];
          setSource(previous => previous === "custom" ? "both" : previous);
          const message = cause instanceof Error ? cause.message : String(cause);
          setCustomRaceError({ fallback: ALGORITHMS[fallback].name, message });
        } finally {
          if (prepareRequest.current === request) {
            prepareRequest.current = null;
            setPreparingRace(false);
          }
        }
      }
    }
    clock.current = { elapsed: 0, accumulator: 0, last: 0 };
    commit(makeRace(values, newSeed ?? current.seed, distribution ?? current.distribution, pair, custom));
    if (input || algorithms) {
      setPrediction(null);
      setReason("");
    }
    setResult(null);
    setReplay(false);
    setError("");
  }, [commit, customProgram]);

  const advance = useCallback(
    (elapsed: number) => {
      const current = raceRef.current;
      const lanes = current.lanes.map((lane) => advanceLane(lane, elapsed)) as [
        Lane,
        Lane,
      ];
      const min = Math.min(...current.input),
        max = Math.max(...current.input);
      lanes.forEach((lane, i) => {
        if (lane.steps > current.lanes[i].steps && lane.lastOperation)
          audio.current?.play(
            lane.values[lane.active[0]] ?? min,
            min,
            max,
            lane.algorithm,
            lane.lastOperation,
            sourceRef.current,
            i,
          );
        if (lane.done && !current.lanes[i].done)
          audio.current?.complete(lane.algorithm, sourceRef.current, i);
      });
      const completed = lanes.every((lane) => lane.done);
      const next = {
        ...current,
        lanes,
        tick: current.tick + 1,
        elapsed,
        status: completed ? ("completed" as const) : current.status,
      };
      commit(next);
      return completed ? next : null;
    },
    [commit],
  );

  useEffect(() => {
    if (race.status !== "running") return;
    let frame = 0;
    clock.current.last = performance.now();
    const loop = (now: number) => {
      if (raceRef.current.status !== "running") return;
      const delta = Math.min(250, Math.max(0, now - clock.current.last));
      clock.current.last = now;
      clock.current.accumulator += delta;
      clock.current.elapsed += delta;
      const interval = 1000 / speedRef.current;
      while (clock.current.accumulator >= interval) {
        clock.current.accumulator -= interval;
        const finished = advance(clock.current.elapsed);
        if (finished) {
          setResult({
            lanes: finished.lanes,
            prediction,
            reason,
            seed: finished.seed,
            input: [...finished.input],
            distribution: finished.distribution,
          });
          return;
        }
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [race.status, advance, prediction, reason]);

  const togglePlay = useCallback(() => {
    if (prepareRequest.current) return;
    const current = raceRef.current;
    if (current.status === "running") {
      const delta = Math.min(
        250,
        Math.max(0, performance.now() - clock.current.last),
      );
      clock.current.elapsed += delta;
      clock.current.accumulator += delta;
      clock.current.last = performance.now();
      audio.current?.stop();
      commit({ ...current, elapsed: clock.current.elapsed, status: "paused" });
    } else {
      clock.current.last = performance.now();
      if (current.status === "completed") {
        clock.current = { elapsed: 0, accumulator: 0, last: 0 };
        setResult(null);
        setReplay(false);
        commit({
          ...current,
          lanes: [
            createLane(current.lanes[0].algorithm, current.input, current.lanes[0].tape, current.lanes[0].program),
            createLane(current.lanes[1].algorithm, current.input, current.lanes[1].tape, current.lanes[1].program),
          ],
          elapsed: 0,
          tick: 0,
          status: "running",
        });
      } else commit({ ...current, status: "running" });
    }
  }, [commit]);

  const singleStep = useCallback(() => {
    if (raceRef.current.status !== "paused") return;
    const finished = advance(raceRef.current.elapsed);
    if (finished)
      setResult({
        lanes: finished.lanes,
        prediction,
        reason,
        seed: finished.seed,
        input: [...finished.input],
        distribution: finished.distribution,
      });
  }, [advance, prediction, reason]);

  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (
        target.closest(
          'input, textarea, select, a, [contenteditable="true"]',
        ) ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        tab !== "arena" || battleMode !== "duel" || target.closest("dialog") ||
        helpOpen || videoOpen
      )
        return;
      if (event.code === "Space" && !target.closest("button")) {
        event.preventDefault();
        togglePlay();
      }
      if (event.code === "ArrowRight") {
        event.preventDefault();
        singleStep();
      }
    };
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [togglePlay, singleStep, tab, battleMode, helpOpen, videoOpen]);

  useEffect(() => {
    const dialog = helpDialog.current;
    if (helpOpen && dialog && !dialog.open) dialog.showModal();
    else if (!helpOpen && dialog?.open) dialog.close();
  }, [helpOpen]);

  useEffect(() => {
    if (battleMode !== "duel" || !playbackPanel.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setControlsVisible(entry.isIntersecting),
      { threshold: 0.2 },
    );
    observer.observe(playbackPanel.current);
    return () => observer.disconnect();
  }, [tab, battleMode]);

  useEffect(
    () => () => {
      prepareRequest.current?.abort();
      audio.current?.dispose();
    },
    [],
  );

  function changeView(next: ViewMode) {
    if (view === next) return;
    const current = raceRef.current;
    if (next === "photo" || view === "photo") {
      if (current.status === "running") return;
      if (next === "photo") {
        numericInput.current = { input: current.input, seed: current.seed, distribution: current.distribution };
        reset(shuffledRanks(photoSide ** 2, current.seed), current.seed, "圖片拼片");
      } else if (numericInput.current) {
        const saved = numericInput.current;
        reset(saved.input, saved.seed, saved.distribution);
        numericInput.current = null;
      }
    }
    setView(next);
  }

  function setPhotoGrid(next: number) {
    setPhotoSide(next);
    const { seed: photoSeed } = raceRef.current;
    reset(shuffledRanks(next ** 2, photoSeed), photoSeed, "圖片拼片");
  }

  function shufflePhoto() {
    const nextSeed = `PHOTO-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase()}`;
    reset(shuffledRanks(photoSide ** 2, nextSeed), nextSeed, "圖片拼片");
  }

  async function loadPhoto(file: File) {
    const version = ++uploadVersion.current;
    setPhotoError("");
    if (!["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif"].includes(file.type) || file.size > 20 * 1024 * 1024) {
      setPhotoError("請選擇不超過 20 MB 的 JPG、PNG、WebP、AVIF 或 GIF。");
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const image = await decodePhoto(url);
      if (uploadVersion.current === version) setUploadedPhoto({ image, name: file.name });
    } catch {
      if (uploadVersion.current === version) setPhotoError("無法讀取這張圖片，請試試其他圖片。");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function applyData(randomize = false) {
    const nextSeed = randomize
      ? `ARENA-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase()}`
      : seed.trim() || "ARENA-2026";
    setSeed(nextSeed);
    const input = generateData(
      size,
      mode === "sorted" ? "random" : mode,
      nextSeed,
    );
    if (mode === "sorted") input.sort((a, b) => a - b);
    reset(input, nextSeed, MODES[mode]);
  }

  function applyCustom() {
    try {
      const values = parseCustomData(custom);
      reset(values, "CUSTOM", "自訂資料");
      setCustomOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "資料格式有誤，請重新輸入。",
      );
    }
  }

  async function toggleSound() {
    if (sound) {
      audio.current?.disable();
      setSound(false);
    } else if (!soundStarting) {
      setSoundStarting(true);
      audio.current?.setVolume(volume / 100);
      const enabled = await audio.current!.enable();
      setSoundStarting(false);
      setSound(enabled);
      setSoundError(
        enabled ? "" : "此瀏覽器目前無法啟用音效，仍可正常進行視覺化。",
      );
    }
  }

  function seek(step: number) {
    if (!result) return;
    audio.current?.stop();
    setReplay(true);
    commit({
      ...raceRef.current,
      lanes: [
        seekLane(result.lanes[0].algorithm, result.input, step, result.lanes[0].tape, result.lanes[0].program),
        seekLane(result.lanes[1].algorithm, result.input, step, result.lanes[1].tape, result.lanes[1].program),
      ],
      tick: step,
      status: "completed",
    });
  }

  function exportResult() {
    if (!result) return;
    const data = {
      title: "Sort Arena 實驗結果",
      seed: result.seed,
      distribution: result.distribution,
      initialArray: result.input,
      prediction: result.prediction,
      reason: result.reason,
      counting:
        "操作步數 = 比較次數 + 不同索引的交換次數 + 陣列寫入次數；播放時間不代表實際執行效能。",
      algorithms: result.lanes.map((l) => ({
        algorithm: laneTitle(l),
        comparisons: l.comparisons,
        swaps: l.swaps,
        writes: l.writes,
        steps: l.steps,
        playbackTimeMs: l.finishedAt,
        sortedArray: l.values,
      })),
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json;charset=utf-8",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `sort-arena-${result.seed}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const running = race.status === "running";
  const predictionLocked = race.status !== "idle";
  const winner: Prediction | null = result
    ? result.lanes[0].steps === result.lanes[1].steps
      ? "tie"
      : result.lanes[0].steps < result.lanes[1].steps
        ? result.lanes[0].algorithm
        : result.lanes[1].algorithm
    : null;
  const winnerName =
    winner === "tie"
      ? t("雙方平手")
      : winner
        ? t("{title} 勝出", { title: laneTitle(result!.lanes.find(lane => lane.algorithm === winner)!) })
        : "";
  const maxSteps = result ? Math.max(...result.lanes.map((l) => l.steps)) : 0;

  return (
    <div ref={shell} className="app-shell" data-theme={theme} data-font-size={fontSize}>
      <ThemeBackdrop theme={theme} />
      <header className="site-header">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setTab("arena");
          }}
          aria-label={t("Sort Arena 首頁")}
        >
          {theme === "classic" ? (
            <span className="brand-mark" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
          ) : (
            <span className="brand-mark brand-emblem" data-emblem={theme}>
              <ThemeEmblem theme={theme} />
            </span>
          )}
          <span>
            sort<span className="brand-light">arena</span>
            <span className="brand-period">.</span>
          </span>
        </a>
        <nav aria-label={t("主要導覽")}>
          <button
            className={tab === "arena" ? "selected" : ""}
            onClick={() => setTab("arena")}
          >
            <FlaskConical size={15} />
            {t("實驗場")}
          </button>
          <button
            className={tab === "learn" ? "selected" : ""}
            onClick={() => setTab("learn")}
          >
            <BookOpen size={15} />
            {t("學習筆記")}
          </button>
          <button className={tab === "playground" ? "selected" : ""} onClick={() => {
            if (raceRef.current.status === "running") togglePlay();
            setTab("playground");
          }}>
            <Code2 size={15} /> Playground
          </button>
        </nav>
        <VersionUpdates />
        <button
          className="icon-button keyboard-button"
          aria-label={t("鍵盤快捷鍵說明")}
          onClick={() => setHelpOpen(!helpOpen)}
        >
          <Keyboard size={19} />
          <span>{t("快捷鍵")}</span>
        </button>
        <div className="header-display-controls">
        <label className="theme-control">
          <Palette size={15} />
          <select
            aria-label={t("視覺主題")}
            value={theme}
            onChange={(event) => setTheme(event.target.value as ThemeId)}
          >
            {THEME_GROUPS.map((group) => (
              <optgroup key={group.label} label={t(group.label)}>
                {group.options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {t(option.label)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="display-select language-control">
          <select aria-label={t("語言")} title={t("語言")} value={language}
            onChange={event => setLanguage(event.target.value as Language)}>
            {LANGUAGES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="display-select font-control">
          <select aria-label={t("字體大小")} title={t("字體大小")} value={fontSize}
            onChange={event => {
              const value = event.target.value as typeof fontSize;
              setFontSize(value);
              savePreference("sort-arena-font-size", value);
            }}>
            <option value="small">{t("小")}</option>
            <option value="medium">{t("中")}</option>
            <option value="large">{t("大")}</option>
          </select>
        </label>
        </div>
      </header>
      <main>
        {tab === "learn" ? (
          <LearningNotes />
        ) : tab === "playground" ? (
          <Playground saved={customProgram} onSave={(program) => {
            setCustomProgram(program);
            savePreference("sort-arena-custom-sort", JSON.stringify(program));
            if (raceRef.current.lanes.some(lane => lane.algorithm === "custom")) {
              void reset(undefined, undefined, undefined, undefined, program);
            }
          }} onArena={() => {
            if (customProgram && !raceRef.current.lanes.some(lane => lane.algorithm === "custom")) {
              void reset(undefined, undefined, undefined, ["custom", raceRef.current.lanes[1].algorithm]);
            }
            setBattleMode("duel");
            setTab("arena");
          }} />
        ) : (
          <>
            <div className="arena-toolbar">
            <div className="arena-mode-switch" role="group" aria-label={t("比較模式")}>
              <button type="button" aria-pressed={battleMode === "duel"} onClick={() => setBattleMode("duel")}>
                <GitCompareArrows size={15} /> {t("1 對 1")}
              </button>
              <button type="button" aria-pressed={battleMode === "multi"} onClick={() => {
                if (raceRef.current.status === "running") togglePlay();
                audio.current?.stop();
                setBattleMode("multi");
              }}>
                <Layers3 size={15} /> {t("多人比較")}
              </button>
              <button type="button" aria-pressed={battleMode === "matrix"} onClick={() => {
                if (raceRef.current.status === "running") togglePlay();
                audio.current?.stop();
                setBattleMode("matrix");
              }}>
                <Grid3X3 size={15} /> {t("分布矩陣")}
              </button>
            </div>
            {battleMode === "duel" && <div className="duel-brandline">
              <h1>{language === "zh-TW" ? "讓演算法，跑給你看。" : "Sort Arena"}</h1>
              <span className="duel-compact-pair">{laneTitle(race.lanes[0])} <b>vs.</b> {laneTitle(race.lanes[1])}</span>
            </div>}
            </div>
            {battleMode === "matrix" ? (
              <DistributionMatrix program={customProgram} onGoPlayground={() => setTab("playground")} />
            ) : battleMode === "multi" ? (
              <MultiArena program={customProgram} chart={chart} audio={audio.current} sound={sound}
                preset={soundPreset} volume={volume / 100} toggleSound={() => void toggleSound()} />
            ) : (
            <>
            <div className="arena-topline duel-topline">
              <div>
                <span className={`status-dot ${running ? "pulsing" : ""}`} />
                <h2>{t("雙演算法競技場")}</h2>
                <span className="race-mode">{t("雙側對照")}</span>
              </div>
              <span className="current-data">
                {t(race.distribution)}
                <span>·</span>
                {t("{count} 個元素", { count: race.input.length })}<span>·</span>
                <code>{race.seed}</code>
              </span>
              <a className="duel-settings-link" href="#arena-settings">{t("設定")}</a>
            </div>

            <section className="algorithm-controls" ref={playbackPanel} aria-label={t("排序法設定")}>
              <div className="panel-topline">
                <h2>
                  <GitCompareArrows size={16} />
                  {t("選擇比較組合")}
                </h2>
              </div>
              <div className="algorithm-pair">
                {race.lanes.map((lane, laneIndex) => {
                  const other = race.lanes[1 - laneIndex].algorithm;
                  return (
                    <label key={laneIndex}>
                      {t(laneIndex === 0 ? "左側演算法" : "右側演算法")}
                      <select
                        aria-label={t(laneIndex === 0 ? "左側演算法" : "右側演算法")}
                        value={lane.algorithm}
                        disabled={race.status !== "idle" || preparingRace}
                        onChange={(event) => {
                          const pair: [Algorithm, Algorithm] = [
                            race.lanes[0].algorithm,
                            race.lanes[1].algorithm,
                          ];
                          pair[laneIndex] = event.target.value as Algorithm;
                          setPrediction(null);
                          setReason("");
                          if (source !== "both" && !pair.includes(source)) {
                            audio.current?.stop();
                            setSource("both");
                          }
                          reset(undefined, undefined, undefined, pair);
                        }}
                      >
                        {ALGORITHM_IDS.map((id) => (
                          <option key={id} value={id} disabled={id === other}>
                            {language === "en" ? ALGORITHMS[id].name : language === "zh-TW"
                              ? `${ALGORITHMS[id].name} · ${t(ALGORITHMS[id].chinese)}`
                              : `${t(ALGORITHMS[id].chinese)} · ${ALGORITHMS[id].name}`}
                          </option>
                        ))}
                        {customProgram && <option value="custom" disabled={other === "custom"}>{customProgram.name} · {t("自訂")}</option>}
                      </select>
                    </label>
                  );
                })}
              </div>
            <div className="transport">
              <button
                className={`play-button ${running ? "is-running" : ""}`}
                onClick={togglePlay}
                disabled={preparingRace}
              >
                {running ? (
                  <Pause size={17} fill="currentColor" />
                ) : (
                  <Play size={17} fill="currentColor" />
                )}
                {t(running ? "暫停競賽" : race.status === "paused" ? "繼續競賽" : race.status === "completed" ? "再比一次" : "開始競賽")}
                <kbd>Space</kbd>
              </button>
              <BattleVideoButton onClick={() => setVideoOpen(true)} disabled={preparingRace} />
              <button
                className="secondary-button step-button"
                aria-label={t("單步")}
                disabled={race.status !== "paused"}
                onClick={singleStep}
                title={t("暫停後使用右方向鍵單步執行")}
              >
                <SkipForward size={16} />
                <span>{t("單步")}</span>
              </button>
              <button
                className="icon-button reset-button"
                onClick={() => reset()}
                title={t("重跑同一份資料")}
                aria-label={t("重設同一份資料")}
              >
                <RotateCcw size={17} />
              </button>
            </div>
            {preparingRace && <p className="custom-race-status" role="status">{t("正在執行自訂演算法…")}</p>}
            {customRaceError && <p className="custom-race-error" role="alert">{t("自訂演算法無法處理這組資料，已換成 {name}。", { name: customRaceError.fallback })} {translateSortError(customRaceError.message, t)}</p>}
            </section>

            <div className="race-grid duel-race-grid" aria-label={t("雙側比賽畫面")}>
              {race.lanes.map((lane, index) => (
                <LanePanel
                  theme={theme}
                  chart={chart}
                  key={lane.algorithm}
                  lane={lane}
                  status={race.status}
                  index={index}
                  elapsed={race.elapsed}
                  replay={replay}
                  originalTime={result?.lanes[index].finishedAt}
                />
              ))}
              <span className="versus-badge">VS</span>
            </div>
            <div className="arena-legend">
              <div>
                {ARENA_LEGEND.map(({ state, label }) => (
                  <span key={state}>
                    <ArenaLegendMarker state={state} theme={legendTheme} palette={chart.palette} />
                    {t(label)}
                  </span>
                ))}
              </div>
              <p>
                <GitCompareArrows size={13} />
                {t("相同資料・相同節拍・每次操作算一步")}
              </p>
            </div>

            <VisualControls
              view={view}
              setView={changeView}
              running={running}
              paletteMode={paletteMode}
              setPaletteMode={setPaletteMode}
              colors={colorPalette}
              setColor={(key, value) => setCustomColors(previous => ({ ...previous, [key]: value }))}
              photoSide={photoSide}
              setPhotoSide={setPhotoGrid}
              shufflePhoto={shufflePhoto}
              photoName={uploadedPhoto?.name ?? ""}
              photoError={photoError}
              loadPhoto={loadPhoto}
              useDemo={() => {
                uploadVersion.current++;
                setUploadedPhoto(null);
                setPhotoError("");
              }}
            />

            {view !== "photo" && (
            <section className="data-panel" aria-label={t("資料設定")}>
              <div className="panel-topline">
                <h2>
                  <Dices size={16} />
                  {t("設定你的實驗")}
                </h2>
                <button
                  className="text-button"
                  disabled={running}
                  onClick={() => {
                    setCustomOpen(!customOpen);
                    setError("");
                  }}
                >
                  <Code2 size={14} />
                  {t("自訂陣列")}
                  <ArrowRight size={13} />
                </button>
              </div>
              <div className="data-controls">
                <label className="distribution-field">
                  {t("資料分布")}
                  <div className="select-wrap">
                    <select
                      value={mode}
                      disabled={running}
                      onChange={(e) => setMode(e.target.value as DataMode)}
                    >
                      {Object.entries(MODES).map(([key, label]) => (
                        <option key={key} value={key}>
                          {t(label)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={14} />
                  </div>
                </label>
                <label className="size-field">
                  <span>
                    {t("元素數量")} <b>{size}</b>
                  </span>
                  <div className="range-field">
                    <span>10</span>
                    <input
                      aria-label={t("元素數量")}
                      type="range"
                      min="10"
                      max="100"
                      value={size}
                      disabled={running}
                      onChange={(e) => setSize(+e.target.value)}
                    />
                    <span>100</span>
                  </div>
                </label>
                <label className="seed-field">
                  {t("隨機種子 Seed")}
                  <input
                    value={seed}
                    maxLength={40}
                    disabled={running}
                    onChange={(e) => setSeed(e.target.value)}
                    aria-label={t("隨機種子 Seed")}
                  />
                </label>
                <div className="generate-actions">
                  <button
                    className="secondary-button apply-button"
                    disabled={running}
                    onClick={() => applyData()}
                  >
                    <Layers3 size={15} />
                    {t("套用資料")}
                  </button>
                  <button
                    className="icon-button shuffle-button"
                    disabled={running}
                    onClick={() => applyData(true)}
                    aria-label={t("隨機換一組資料")}
                    title={t("使用新 seed 隨機換一組")}
                  >
                    <Shuffle size={17} />
                  </button>
                </div>
              </div>
              {customOpen && (
                <div className="custom-editor">
                  <label htmlFor="custom-array">
                    {t("輸入 2～100 個整數（1～100），以逗號分隔")}
                  </label>
                  <div>
                    <input
                      id="custom-array"
                      placeholder={t("例如：42, 8, 65, 23, 91, 16")}
                      value={custom}
                      onChange={(e) => setCustom(e.target.value)}
                      disabled={running}
                      aria-describedby={error ? "custom-error" : undefined}
                      aria-invalid={!!error}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") applyCustom();
                      }}
                    />
                    <button
                      className="secondary-button"
                      disabled={running}
                      onClick={applyCustom}
                    >
                      {t("載入陣列")}
                    </button>
                  </div>
                  {error && (
                    <p role="alert" id="custom-error">
                      {translateSortError(error, t)}
                    </p>
                  )}
                </div>
              )}
            </section>

            )}

            <section className="prediction-panel" aria-label={t("賽前預測")}>
              <div className="prediction-prompt">
                <span className="sparkle-box">
                  <Sparkles size={18} />
                </span>
                <div>
                  <h2>{t("先猜猜，誰會更快？")}</h2>
                  <p>{t("預測誰用更少操作完成排序")}</p>
                </div>
              </div>
              <div className="prediction-options">
                {([
                  [race.lanes[0].algorithm, laneTitle(race.lanes[0])],
                  [race.lanes[1].algorithm, laneTitle(race.lanes[1])],
                  ["tie", "平手"],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    disabled={predictionLocked}
                    className={prediction === value ? `chosen ${value}` : ""}
                    aria-pressed={prediction === value}
                    onClick={() =>
                      setPrediction(prediction === value ? null : value)
                    }
                  >
                    {prediction === value && <Check size={13} />}
                    {t(label)}
                  </button>
                ))}
              </div>
              <input
                className="reason-input"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={120}
                placeholder={t("你的理由？（選填）")}
                aria-label={t("預測理由")}
                disabled={predictionLocked}
              />
            </section>

            <section
              className="playback-panel"
              aria-label={t("播放控制")}
            >
              <div className="playback-main">
                <div className="speed-control">
                  <label htmlFor="speed">
                    <Gauge size={15} />
                    {t("播放速度")}
                    <span>
                      <b>{speed}</b> {t("步／秒")}
                    </span>
                  </label>
                  <div>
                    <span>{t("慢")}</span>
                    <input
                      id="speed"
                      type="range"
                      min="1"
                      max="60"
                      value={speed}
                      onChange={(e) => {
                        const value = +e.target.value;
                        const progress = Math.min(
                          1,
                          clock.current.accumulator / (1000 / speedRef.current),
                        );
                        clock.current.accumulator = progress * (1000 / value);
                        speedRef.current = value;
                        setSpeed(value);
                      }}
                    />
                    <span>{t("快")}</span>
                  </div>
                </div>
                <div className="playback-status">
                  <span className={`status-dot ${running ? "pulsing" : ""}`} />
                  {t(STATUS[race.status])}
                  <span className="step-count">
                    {t("步驟 {number}", { number: format(race.tick).padStart(3, "0") })}
                  </span>
                </div>
              </div>
              <div className="audio-controls">
                <button
                  onClick={toggleSound}
                  className={`sound-toggle ${sound ? "on" : ""}`}
                  aria-pressed={sound}
                  disabled={soundStarting}
                >
                  {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
                  {t("排序音效")}
                  <span className="toggle-track">
                    <i />
                  </span>
                </button>
                <button
                  className="sound-test-button"
                  aria-label={t("測試音效")}
                  title={t("播放測試音")}
                  disabled={!sound}
                  onClick={() => audio.current?.preview()}
                >
                  <Play size={13} />
                  {t("測試音效")}
                </button>
                <div className="volume-control">
                  <label htmlFor="volume">{t("音量")}</label>
                  <input
                    id="volume"
                    aria-label={t("音量")}
                    type="range"
                    min="0"
                    max={MAX_SOUND_VOLUME}
                    value={volume}
                    onChange={(e) => {
                      setVolume(+e.target.value);
                      audio.current?.setVolume(+e.target.value / 100);
                    }}
                  />
                  <span>{volume}%</span>
                </div>
                <label className="audio-source">
                  {t("音效風格")}
                  <select
                    value={soundPreset}
                    onChange={(event) => {
                      const value = event.target.value;
                      const preset = SOUND_PRESETS.find((option) => option.id === value);
                      if (preset) setSoundPreset(preset.id);
                    }}
                  >
                    {SOUND_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>{t(preset.label)}</option>
                    ))}
                  </select>
                </label>
                <label className="audio-source">
                  {t("聲音來源")}
                  <select
                    aria-label={t("聲音來源")}
                    value={source}
                    onChange={(e) => {
                      audio.current?.stop();
                      setSource(e.target.value as Source);
                    }}
                  >
                    <option value="both">{t("雙側 · 立體聲")}</option>
                    {race.lanes.map((lane) => (
                      <option key={lane.algorithm} value={lane.algorithm}>
                        {laneTitle(lane)}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="audio-hint">
                  <AudioLines size={14} />
                  {t("數值越高，音調越高")}
                </span>
              </div>
              {soundError && (
                <p className="audio-error" role="status">
                  {t(soundError)}
                </p>
              )}
            </section>

            {result ? (
              <section className="result-panel" aria-label={t("競賽結果")}>
                <div className="result-top">
                  <div className="result-heading">
                    <span className="trophy-icon">
                      <Trophy size={24} />
                    </span>
                    <div>
                      <div className="section-kicker">{t("RACE COMPLETE")}</div>
                      <h2>
                        {winnerName}
                        <span>{t("以操作步數計算")}</span>
                      </h2>
                    </div>
                  </div>
                  <button className="secondary-button" onClick={exportResult}>
                    <Download size={15} />
                    {t("匯出結果 JSON")}
                  </button>
                </div>
                <div className="result-comparison">
                  {result.lanes.map((l) => (
                    <div key={l.algorithm} className={l.algorithm}>
                      <span>
                        {laneTitle(l)}
                      </span>
                      <div className="result-bar-track">
                        <div
                          style={{
                            width: `${Math.max(1, (l.steps / maxSteps) * 100)}%`,
                          }}
                        />
                      </div>
                      <strong>
                        {format(l.steps)}
                        <small> {t("步")}</small>
                      </strong>
                    </div>
                  ))}
                </div>
                <p className="result-message">
                  {t(result.prediction
                    ? result.prediction === winner
                      ? "預測命中！"
                      : "這次結果和預測不同，再換一組資料觀察看看。"
                    : "下次試著在開始前預測勝負。")}{" "}
                  {t(result.distribution === "已排序" ||
                  result.distribution === "接近排序"
                    ? "已排序資料會讓部分演算法提早完成，也可能讓固定末端 pivot 的 Quick Sort 退化。"
                    : "結果會隨資料分布與演算法策略改變，試著調整輸入，探索兩種策略的差異。")}
                </p>
                {result.reason && (
                  <p className="prediction-reason">
                    {t("你的預測理由：{reason}", { reason: result.reason })}
                  </p>
                )}
                <div className="replay-control">
                  <label htmlFor="replay">
                    <RotateCcw size={14} />
                    {t("回看每一步")}
                    <span>
                      {race.tick} / {maxSteps}
                    </span>
                  </label>
                  <input
                    id="replay"
                    aria-label={t("排序回放進度")}
                    type="range"
                    min="0"
                    max={maxSteps}
                    value={race.tick}
                    onChange={(e) => seek(+e.target.value)}
                  />
                  <span>{t("拖曳靜音回放 · 結果統計保留")}</span>
                </div>
              </section>
            ) : (
              <section className="insight-panel">
                <span className="insight-icon">
                  <FlaskConical size={22} />
                </span>
                <div>
                  <div className="section-kicker">{t("A LITTLE EXPERIMENT")}</div>
                  <h3>{t("排序法的快慢，取決於資料嗎？")}</h3>
                  <p>
                    {t("試試「已排序」資料。當 pivot 總是落在區間末端，快速排序也可能遇上它的最差情況。")}
                  </p>
                </div>
                <button className="text-button" onClick={() => setTab("learn")}>
                  {t("探索原理")}
                  <ArrowRight size={15} />
                </button>
              </section>
            )}
            <p className="fairness-note">
              <Info size={13} />
              {t("此處比較操作步數。播放時間包含視覺化延遲，不能代表演算法實際執行效能。")}
            </p>
            </>
            )}
          </>
        )}
      </main>
      <footer>
        <span className="footer-brand">
          sortarena<span>.</span>
        </span>
        <p>{t("把抽象變具體，把學習變有趣。")}</p>
        <span>
          {t("為好奇心而做")} <Sparkles size={12} />
        </span>
      </footer>
      {tab === "arena" && battleMode === "duel" &&
        !controlsVisible &&
        (running || race.status === "paused") && (
          <aside className="floating-playback" aria-label={t("浮動播放控制")}>
            <span>
              <span className="status-dot" />
              {t("步驟 {number}", { number: format(race.tick).padStart(3, "0") })}
            </span>
            <button
              onClick={togglePlay}
              aria-label={t(running ? "暫停播放" : "繼續播放")}
            >
              {running ? <Pause size={15} /> : <Play size={15} />}
              {t(running ? "暫停" : "繼續")}
            </button>
            <button
              onClick={singleStep}
              disabled={race.status !== "paused"}
              aria-label={t("浮動單步執行")}
            >
              <SkipForward size={15} />
              {t("單步")}
            </button>
          </aside>
        )}
      {videoOpen && battleMode === "duel" && (
        <VideoStudio
          entries={race.lanes.map(lane => ({ lane, input: race.input }))}
          seed={race.seed}
          chart={chart}
          sound={sound}
          preset={soundPreset}
          volume={volume / 100}
          onClose={() => setVideoOpen(false)}
        />
      )}
      <dialog
        ref={helpDialog}
        className="help-dialog"
        aria-labelledby="help-title"
        onCancel={() => setHelpOpen(false)}
        onClose={() => setHelpOpen(false)}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const items = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(
              'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex="0"]',
            ),
          );
          const first = items[0],
            last = items[items.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
      >
        <div>
          <h2 id="help-title">
            <Keyboard size={20} />
            {t("鍵盤快捷鍵")}
          </h2>
          <button
            autoFocus
            className="icon-button"
            aria-label={t("關閉快捷鍵說明")}
            onClick={() => setHelpOpen(false)}
          >
            <X size={19} />
          </button>
        </div>
        <p>
          <kbd>Space</kbd>
          <span>{t("開始、暫停或繼續競賽")}</span>
        </p>
        <p>
          <kbd>→</kbd>
          <span>{t("暫停時，兩側各前進一步")}</span>
        </p>
        <p>
          <kbd>Tab</kbd>
          <span>{t("依序移動到各個控制項")}</span>
        </p>
        <small>{t("輸入欄位保留原本行為；按鈕上的空白鍵會啟動該按鈕。")}</small>
      </dialog>
    </div>
  );
}
