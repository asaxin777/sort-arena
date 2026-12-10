import { useLanguage } from "./language";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Code2, FlaskConical, Play } from "lucide-react";
import guide from "../Playground 演算法範例.md?raw";
import guideUrl from "../Playground 演算法範例.md?url";
import { runCustomSort, type CustomProgram } from "./customSort";
import { parseCustomData } from "./engine";
import { advanceLane, createLane, seekLane, type Lane } from "./player";
import { VisualChart } from "./VisualChart";
import { PALETTES, type ChartOptions } from "./visuals";

const EXAMPLES = [...guide.matchAll(/^## (.+)\s+\x60\x60\x60javascript\r?\n([\s\S]*?)^\x60\x60\x60/gm)]
  .map(([, label, code]) => ({ label, name: label.split("｜")[0], code: code.trim() }));
const VALIDATION = [[7, 2, 7, 1, 100, 10], [9, 5, 3, 1], [1, 2, 2, 7]];

export function Playground({ saved, onSave, onArena }: {
  saved: CustomProgram | null;
  onSave: (program: CustomProgram) => void;
  onArena: () => void;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState(saved?.name ?? EXAMPLES[0].name);
  const [code, setCode] = useState(saved?.code ?? EXAMPLES[0].code);
  const [input, setInput] = useState("16, 7, 28, 7, 4, 20, 12");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<{ initial: number[]; sorted: number[]; lane: Lane; total: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setPreview(current => current && !current.lane.done
        ? { ...current, lane: advanceLane(current.lane, current.lane.steps * 55) }
        : current);
    }, 55);
    return () => window.clearInterval(timer);
  }, [playing]);

  useEffect(() => {
    if (preview?.lane.done) setPlaying(false);
  }, [preview]);

  function clearPreview() {
    setPreview(null);
    setPlaying(false);
    setError("");
    setMessage("");
  }

  async function run(register: boolean) {
    const job = new AbortController();
    request.current?.abort();
    request.current = job;
    clearPreview();
    setBusy(true);
    try {
      if (!name.trim()) throw new Error("請為演算法輸入名稱。");
      const current = { name: name.trim(), code };
      const initial = parseCustomData(input);
      const { tape, values } = await runCustomSort(code, initial, job.signal);
      if (register) {
        for (const fixture of VALIDATION) {
          await runCustomSort(code, fixture, job.signal);
        }
        if (job.signal.aborted) return;
        onSave(current);
        setMessage(`「${current.name}」已加入競賽。`);
      } else {
        setMessage(`驗證通過。排序結果為 ${values.join(", ")}。`);
      }
      if (job.signal.aborted) return;
      const lane = createLane("custom", initial, tape, current);
      const total = tape.filter(event => event.type === "compare" || event.type === "swap" || event.type === "write").length;
      setPreview({ initial, sorted: values, lane, total });
      setPlaying(!register && !lane.done);
    } catch (cause) {
      if (!job.signal.aborted) setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      if (request.current === job) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  function seek(step: number) {
    if (!preview) return;
    setPlaying(false);
    setPreview({ ...preview, lane: seekLane("custom", preview.initial, step, preview.lane.tape, preview.lane.program) });
  }

  const previewChart: ChartOptions | null = preview ? {
    view: "bars",
    palette: PALETTES.aurora,
    photo: null,
    photoSide: 0,
    scaleMax: Math.max(...preview.initial),
  } : null;

  return (
    <section className="playground" aria-label={t("排序 Playground")}>
      <header className="playground-header">
        <div>
          <h1><Code2 size={26} /> {t("排序 Playground")}</h1>
          <p>用 JavaScript（ES5）寫出 <code>function sort()</code>，試跑後加入競賽。</p>
        </div>
        <a className="playground-guide-link" href={guideUrl} download="Playground 演算法範例.md">
          <BookOpen size={16} /> 下載 Markdown 範例
        </a>
      </header>

      <div className="playground-grid">
        <section className="playground-panel" aria-label="程式編輯器">
          <div className="playground-fields">
            <label>{t("演算法名稱")}
              <input value={name} maxLength={32} disabled={busy} onChange={event => { setName(event.target.value); clearPreview(); }} />
            </label>
            <label>{t("載入範例")}
              <select value="" disabled={busy} onChange={event => {
                const example = EXAMPLES[+event.target.value];
                if (!example) return;
                setName(example.name);
                setCode(example.code);
                clearPreview();
              }}>
                <option value="" disabled>選一個演算法</option>
                {EXAMPLES.map((example, index) => <option key={example.name} value={index}>{example.label}</option>)}
              </select>
            </label>
          </div>
          <label className="playground-code">{t("演算法程式碼")}
            <textarea value={code} rows={18} maxLength={12000} spellCheck={false} autoCapitalize="off" disabled={busy}
              onChange={event => { setCode(event.target.value); clearPreview(); }} />
          </label>
          <label className="playground-input">{t("試跑資料")}
            <input value={input} disabled={busy} onChange={event => { setInput(event.target.value); clearPreview(); }} />
          </label>
          <div className="playground-actions">
            <button className="secondary-button" disabled={busy} onClick={() => void run(false)}><Play size={16} /> {t("試跑程式")}</button>
            <button className="play-button" disabled={busy} onClick={() => void run(true)}>
              <FlaskConical size={16} /> {t("加入競賽")}
            </button>
            {saved && <button className="text-button" onClick={onArena}>{t("前往競賽")} <ArrowRight size={15} /></button>}
          </div>
          {busy && <p role="status">正在驗證程式…</p>}
          {error && <p className="custom-race-error" role="alert">{error}</p>}
          {message && <p className="custom-race-status" role="status">{message}</p>}
          {saved && <p className="playground-saved">目前自訂席位：{saved.name}</p>}
        </section>

        <aside className="playground-aside">
          <section className="playground-panel" aria-label={t("試跑預覽")}>
            <h2>{t("試跑預覽")}</h2>
            {preview && previewChart ? (
              <>
                <VisualChart lane={preview.lane} title={preview.lane.program?.name ?? name} options={previewChart} />
                <div className="playground-preview-controls">
                  <label>步數 {preview.lane.steps} / {preview.total}
                    <input type="range" aria-label="試跑步數" min={0} max={preview.total} value={preview.lane.steps}
                      onChange={event => seek(+event.target.value)} />
                  </label>
                  <ul aria-label="操作統計">
                    <li>{t("比較")} <b>{preview.lane.comparisons}</b></li>
                    <li>交換 <b>{preview.lane.swaps}</b></li>
                    <li>寫入 <b>{preview.lane.writes}</b></li>
                  </ul>
                  <p>結果 <output>{preview.sorted.join(", ")}</output></p>
                </div>
              </>
            ) : <p>執行程式後，可在這裡看排序步驟和結果。</p>}
          </section>
          <section className="playground-panel playground-api" aria-label="排序程式介面">
            <h2>排序程式介面</h2>
            <dl>
              <dt><code>size()</code> / <code>read(i)</code></dt><dd>取得元素數量或指定索引的值。</dd>
              <dt><code>compare(i, j)</code> / <code>compareValue(i, value)</code></dt><dd>回傳負數、零或正數，並記錄一次比較。</dd>
              <dt><code>swap(i, j)</code> / <code>write(i, value)</code></dt><dd>修改資料並記錄交換或寫入。</dd>
            </dl>
            <p>索引從 0 開始。只有比較、交換和寫入 API 會計入操作步數。自訂席位一次保留一個程式，重新加入即可更新。</p>
          </section>
        </aside>
      </div>
    </section>
  );
}
