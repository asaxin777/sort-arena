import { translateSortError, useLanguage } from "./language";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Layers3, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { ALGORITHMS, ALGORITHM_IDS, generateData, type Algorithm, type Distribution, type SortEvent } from "./engine";
import { advanceLane, createLane, laneTitle } from "./player";
import { paintRaceChart, VIEW_MODES, type ChartOptions } from "./visuals";
import { VideoStudio } from "./VideoStudio";
import { BattleVideoButton } from "./BattleVideoButton";
import type { VideoLane } from "./video";
import type { SortAudio, SoundPreset } from "./audio";
import { runCustomSort, type CustomProgram } from "./customSort";

const DATASETS = [
  { id: "random", label: "隨機", short: "隨機" },
  { id: "nearly", label: "接近排序", short: "近序" },
  { id: "reversed", label: "完全反向", short: "反向" },
  { id: "duplicates", label: "大量重複值", short: "重複" },
] as const;
type Dataset = (typeof DATASETS)[number];
const SEED = "ARENA-MATRIX";
type RunStatus = "idle" | "running" | "paused" | "done";

const MiniTile = memo(function MiniTile({ entry, chart, winner }: {
  entry: VideoLane; chart: ChartOptions; winner: boolean;
}) {
  const { t } = useLanguage();
  const ref = useRef<HTMLCanvasElement>(null);
  const { lane, group } = entry;
  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) paintRaceChart(ctx, lane, canvas.width, canvas.height, chart);
  }, [chart, lane]);

  return (
    <div className="matrix-tile" data-group={group ? t(group.short) : undefined} data-done={lane.done} data-winner={winner}>
      <canvas ref={ref} width={240} height={112} role="img"
        data-chart={chart.view}
        data-values={lane.values.join(",")}
        aria-label={`${laneTitle(lane)} · ${group ? `${t(group.label)} · ` : ""}${lane.steps} ${t("步")}`} />
      <div className="matrix-tile-meta">
        <span>{group?.short}</span>
        <strong>{lane.steps}{lane.done && <Check size={10} aria-label={t("已完成")} />}</strong>
      </div>
    </div>
  );
});

type Props = {
  program: CustomProgram | null;
  chart: ChartOptions;
  audio: SortAudio | null;
  sound: boolean;
  preset: SoundPreset;
  volume: number;
  toggleSound: () => void;
};

export function MultiArena({ program, chart, audio, sound, preset, volume, toggleSound }: Props) {
  const { t } = useLanguage();
  const [algorithms, setAlgorithms] = useState<readonly Algorithm[]>(ALGORITHM_IDS);
  const [groups, setGroups] = useState<readonly Distribution[]>(["random"]);
  const [size, setSize] = useState(24);
  const [seed, setSeed] = useState(SEED);
  const [speed, setSpeed] = useState(90);
  const [view, setView] = useState<Exclude<ChartOptions["view"], "photo">>(chart.view === "photo" ? "bars" : chart.view);
  const [status, setStatus] = useState<RunStatus>("idle");
  const [snapshot, setSnapshot] = useState<VideoLane[] | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const arena = useRef<HTMLElement>(null);
  const live = useRef<VideoLane[]>([]);
  const time = useRef({ elapsed: 0, carry: 0 });

  const activeGroups = useMemo(() => DATASETS.filter(group => groups.includes(group.id)), [groups]);
  const inputs = useMemo(() => activeGroups.map(group => ({ group, input: generateData(size, group.id, seed) })),
    [activeGroups, seed, size]);
  const available: readonly Algorithm[] = program ? [...ALGORITHM_IDS, "custom"] : ALGORITHM_IDS;
  const selected = available.filter(id => algorithms.includes(id));
  const usesCustom = algorithms.includes("custom");
  const compilation = useMemo(() => program && usesCustom ? { program, inputs } : null, [inputs, program, usesCustom]);
  const [compiled, setCompiled] = useState<{
    compilation: NonNullable<typeof compilation>; tapes?: SortEvent[][]; error?: { distribution: string; detail: string };
  } | null>(null);
  const ready = !compilation || (compiled?.compilation === compilation && !!compiled.tapes);
  const compileError = compiled?.compilation === compilation ? compiled?.error : undefined;

  useEffect(() => {
    if (!compilation) return;
    const controller = new AbortController();
    Promise.all(compilation.inputs.map(async ({ group, input }) => {
      try {
        return (await runCustomSort(compilation.program.code, input, controller.signal)).tape;
      } catch (cause) {
        throw { distribution: group.label, detail: cause instanceof Error ? cause.message : String(cause) };
      }
    })).then(tapes => {
      if (!controller.signal.aborted) setCompiled({ compilation, tapes });
    }).catch(error => {
      if (!controller.signal.aborted) {
        setCompiled({ compilation, error });
        controller.abort();
      }
    });
    return () => controller.abort();
  }, [compilation]);

  const base = useMemo(() => {
    if (!ready) return [];
    const ids: readonly Algorithm[] = program ? [...ALGORITHM_IDS, "custom"] : ALGORITHM_IDS;
    return ids.filter(id => algorithms.includes(id)).flatMap(algorithm =>
      inputs.map(({ group, input }, index) => ({
        input,
        group,
        lane: createLane(algorithm, input, algorithm === "custom" ? compiled?.tapes?.[index] : undefined,
          algorithm === "custom" ? program ?? undefined : undefined),
      })),
    );
  }, [algorithms, compiled, inputs, program, ready]);
  const options = useMemo<ChartOptions>(() => ({
    ...chart,
    view,
    scaleMax: Math.max(1, ...base.flatMap(entry => entry.input)),
  }), [base, chart, view]);

  const entries = snapshot ?? base;
  const finished = entries.filter(entry => entry.lane.done).length;
  const isRunning = status === "running";

  function reset() {
    live.current = [];
    time.current = { elapsed: 0, carry: 0 };
    setSnapshot(null);
    setStatus("idle");
    audio?.stop();
  }

  function toggleRace() {
    if (!ready) return;
    if (isRunning) {
      setStatus("paused");
      audio?.stop();
      return;
    }
    if (status !== "paused") {
      live.current = base;
      time.current = { elapsed: 0, carry: 0 };
      setSnapshot(base);
    }
    setStatus("running");
    const settings = arena.current?.querySelector("details");
    if (settings) settings.open = false;
    arena.current?.scrollIntoView({ block: "start" });
  }

  useEffect(() => () => audio?.stop(), [audio]);

  useEffect(() => {
    if (!isRunning) return;
    let frame = 0;
    let previous = performance.now();
    const interval = 1000 / speed;
    const play = (now: number) => {
      const delta = Math.min(100, Math.max(0, now - previous));
      previous = now;
      time.current.carry += delta;
      const ticks = Math.floor(time.current.carry / interval);
      if (ticks > 0) {
        time.current.carry -= ticks * interval;
        const started = time.current.elapsed;
        time.current.elapsed += ticks * interval;
        live.current = live.current.map((entry, index) => {
          if (entry.lane.done) return entry;
          let lane = entry.lane;
          for (let tick = 0; tick < ticks && !lane.done; tick++) {
            lane = advanceLane(lane, started + (tick + 1) * interval);
          }
          if (audio?.enabled && index % activeGroups.length === 0 && index / activeGroups.length < 2) {
            const pan = index / activeGroups.length;
            if (lane.done) audio.complete(lane.algorithm, "both", pan);
            else if (lane.lastOperation) {
              const min = Math.min(...entry.input);
              const max = Math.max(...entry.input);
              audio.play(lane.values[lane.active[0]] ?? min, min, max, lane.algorithm, lane.lastOperation, "both", pan);
            }
          }
          return { ...entry, lane };
        });
        setSnapshot(live.current);
        if (live.current.every(entry => entry.lane.done)) {
          setStatus("done");
          return;
        }
      }
      frame = requestAnimationFrame(play);
    };
    frame = requestAnimationFrame(play);
    return () => cancelAnimationFrame(frame);
  }, [activeGroups.length, audio, isRunning, speed]);

  function toggleAlgorithm(algorithm: Algorithm) {
    if (algorithms.includes(algorithm) ? algorithms.length <= 2 : algorithms.length >= 8) return;
    reset();
    setAlgorithms(current => current.includes(algorithm) ? current.filter(id => id !== algorithm) : [...current, algorithm]);
  }

  function toggleDataset(dataset: Dataset) {
    if (groups.includes(dataset.id) && groups.length <= 1) return;
    reset();
    setGroups(current => current.includes(dataset.id) ? current.filter(id => id !== dataset.id) : [...current, dataset.id]);
  }

  const bestByGroup = new Map<string, number>();
  if (status === "done") {
    for (const { group, lane } of entries) {
      if (group) bestByGroup.set(group.id, Math.min(bestByGroup.get(group.id) ?? Infinity, lane.steps));
    }
  }

  return (
    <section ref={arena} className="matrix-arena" aria-label={t("多人比較競技場")}>
      <div className="matrix-controls">
        <div className="matrix-heading">
          <h1><Layers3 size={17} /> {t("多人比較")}</h1>
          <span role="status">{isRunning || status === "paused" ? t("完成 {finished} / {total}", { finished, total: entries.length }) :
            status === "done" ? t("全部完成 · {total} 場", { total: entries.length }) : t("{algorithms} 種演算法 × {groups} 組資料", { algorithms: selected.length, groups: groups.length })}</span>
        </div>
        <div className="matrix-transport">
          <button type="button" className={`play-button ${isRunning ? "is-running" : ""}`} onClick={toggleRace} disabled={!ready}>
            {isRunning ? <Pause size={16} /> : <Play size={16} />}
            {t(isRunning ? "暫停比較" : status === "paused" ? "繼續比較" : status === "done" ? "重新比較" : "開始比較")}
          </button>
          <button type="button" className="icon-button" aria-label={t("重置多人比較")} onClick={reset}><RotateCcw size={16} /></button>
          <button type="button" className="icon-button" aria-label={t("多人排序音效")} aria-pressed={sound} onClick={toggleSound}>
            {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
          <BattleVideoButton onClick={() => setExportOpen(true)} disabled={!ready} />
        </div>
      </div>

      <details className="matrix-settings">
        <summary><span>{t("比較設定")}</span><span>{t("{count} 個元素", { count: size })} · {seed}</span><ChevronDown size={13} /></summary>
        <div className="matrix-config">
          <fieldset disabled={isRunning}>
            <legend>{t("演算法")}</legend>
            <button className="text-button" type="button" onClick={() => { reset(); setAlgorithms(ALGORITHM_IDS); }}>{t("全選八種")}</button>
            <div className="matrix-checks">{available.map(id => (
              <label key={id}><input type="checkbox" checked={algorithms.includes(id)}
                disabled={algorithms.includes(id) ? algorithms.length === 2 : algorithms.length === 8} onChange={() => toggleAlgorithm(id)} />
                {id === "custom" ? program?.name : ALGORITHMS[id].name}
              </label>
            ))}</div>
            {program && <p className="matrix-note">{t("最多選八種。若已滿，取消一種內建演算法後可勾選自訂席位。")}</p>}
          </fieldset>
          <fieldset disabled={isRunning}>
            <legend>{t("資料分布")}</legend>
            <button className="text-button" type="button" onClick={() => { reset(); setGroups(DATASETS.map(group => group.id)); }}>{t("全選四組資料")}</button>
            <div className="matrix-checks">{DATASETS.map(group => (
              <label key={group.id}><input type="checkbox" checked={groups.includes(group.id)}
                disabled={groups.length === 1 && groups.includes(group.id)} onChange={() => toggleDataset(group)} />
                {t(group.label)}
              </label>
            ))}</div>
          </fieldset>
          <div className="matrix-config-row">
            <label>{t("元素數量")}
              <select value={size} disabled={isRunning} onChange={event => { reset(); setSize(+event.target.value); }}>
                {[16, 24, 32, 48].map(count => <option key={count} value={count}>{count}</option>)}
              </select>
            </label>
            <label>{t("播放速度")}
              <select value={speed} onChange={event => setSpeed(+event.target.value)}>
                {[30, 60, 90, 180, 300].map(value => <option key={value} value={value}>{value} {t("步／秒")}</option>)}
              </select>
            </label>
            <label>{t("圖表")}
              <select value={view} onChange={event => setView(event.target.value as typeof view)}>
                {VIEW_MODES.filter(mode => mode.id !== "photo").map(mode => <option key={mode.id} value={mode.id}>{t(mode.label)}</option>)}
              </select>
            </label>
            <button className="secondary-button" type="button" disabled={isRunning}
              onClick={() => {
                reset();
                setSeed(`MATRIX-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase()}`);
              }}>{t("換一組資料")}</button>
          </div>
        </div>
      </details>

      {compileError && <p className="custom-race-error" role="alert">{t("自訂演算法無法參賽。")}{" "}{t(compileError.distribution)}: {translateSortError(compileError.detail, t)}</p>}
      {!ready && !compileError && <p className="custom-race-status" role="status">{t("正在執行自訂演算法…")}</p>}
      {ready && <div className="matrix-grid" aria-label={t("演算法比較矩陣")}>
        {selected.map((algorithm, index) => (
          <article className="matrix-card" key={algorithm} aria-label={algorithm === "custom" ? program?.name : ALGORITHMS[algorithm].name}>
            <h2>{algorithm === "custom" ? program?.name : ALGORITHMS[algorithm].name}</h2>
            <div className="matrix-card-data" data-columns={activeGroups.length > 1 ? 2 : 1}>
              {entries.slice(index * activeGroups.length, (index + 1) * activeGroups.length).map(entry => (
                <MiniTile key={entry.group?.id} entry={entry} chart={options}
                  winner={entry.group != null && bestByGroup.get(entry.group.id) === entry.lane.steps} />
              ))}
            </div>
          </article>
        ))}
      </div>}
      <p className="matrix-note">{t("每格顯示操作步數。同組資料使用相同輸入，完成後標出該組步數最少者。")}</p>
      {exportOpen && (
        <VideoStudio entries={base} seed={seed} chart={options} sound={sound}
          preset={preset} volume={volume} onClose={() => setExportOpen(false)} />
      )}
    </section>
  );
}
