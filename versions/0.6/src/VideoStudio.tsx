import { useEffect, useRef, useState } from "react";
import { Download, Film, X } from "lucide-react";
import type { SoundPreset } from "./audio";
import { canRecordVideo, recordRace, type VideoLane } from "./video";
import type { ChartOptions } from "./visuals";

type VideoStudioProps = {
  entries: readonly VideoLane[];
  seed: string;
  chart: ChartOptions;
  sound: boolean;
  preset: SoundPreset;
  volume: number;
  onClose: () => void;
};

export function VideoStudio({ entries, seed, chart, sound, preset, volume, onClose }: VideoStudioProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const job = useRef<AbortController | null>(null);
  const objectUrl = useRef("");
  const [seconds, setSeconds] = useState(10);
  const [portrait, setPortrait] = useState(true);
  const [audio, setAudio] = useState(sound);
  const [progress, setProgress] = useState<number | null>(null);
  const [video, setVideo] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState("");
  const supported = canRecordVideo();
  const busy = progress !== null;

  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
    return () => {
      job.current?.abort();
      job.current = null;
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = "";
    };
  }, []);

  async function generate() {
    if (job.current || (chart.view === "photo" && !chart.photo)) return;
    const controller = new AbortController();
    job.current = controller;
    setError("");
    setProgress(0);
    try {
      const recording = await recordRace(entries, seed, chart, { seconds, portrait, audio, preset, volume },
        controller.signal, setProgress);
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(recording.blob);
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = url;
      setVideo({ url, name: `sort-arena-0.4.${recording.extension}` });
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "影片生成失敗。");
    } finally {
      if (job.current === controller) {
        job.current = null;
        setProgress(null);
      }
    }
  }

  return (
    <dialog ref={dialog} className="video-studio" aria-labelledby="video-title" onClose={onClose}>
      <header>
        <h2 id="video-title"><Film size={20} /> 影片工作室</h2>
        <button className="icon-button" aria-label="關閉影片工作室" onClick={() => dialog.current?.close()}>
          <X size={18} />
        </button>
      </header>
      <p>將目前的 {entries.length} 場排序錄成短片，完整競賽會自動縮放到所選秒數。</p>
      <div className="video-options">
        <label>
          影片版型
          <select value={portrait ? "portrait" : "landscape"} disabled={busy}
            onChange={event => setPortrait(event.target.value === "portrait")}>
            <option value="portrait">直式 9:16 · 720 × 1280</option>
            <option value="landscape">橫式 16:9 · 1280 × 720</option>
          </select>
        </label>
        <label>
          影片長度
          <select value={seconds} disabled={busy} onChange={event => setSeconds(+event.target.value)}>
            <option value={5}>5 秒</option>
            <option value={10}>10 秒</option>
            <option value={15}>15 秒</option>
          </select>
        </label>
      </div>
      <label className="video-audio">
        <input type="checkbox" checked={audio} disabled={busy} onChange={event => setAudio(event.target.checked)} />
        加入排序音效
        {entries.length > 2 && <small>（第一組資料的前兩種演算法）</small>}
      </label>
      {busy && (
        <div className="video-progress" role="status" aria-live="off">
          <progress value={progress} max={1} aria-label="影片生成進度" />
          <span>{Math.round(progress * 100)}%</span>
        </div>
      )}
      {!supported && <p role="status">這個瀏覽器目前無法生成影片。</p>}
      {chart.view === "photo" && !chart.photo && <p role="status">請等待圖片載入，或選擇一張其他圖片。</p>}
      {error && <p className="studio-error" role="alert">{error}</p>}
      {video && (
        <div className="video-result">
          <video src={video.url} controls playsInline aria-label="排序影片預覽" />
          <a className="studio-download" href={video.url} download={video.name}><Download size={16} /> 下載影片</a>
        </div>
      )}
      <div className="video-actions">
        <button className="secondary-button apply-button" onClick={generate}
          disabled={!supported || busy || (chart.view === "photo" && !chart.photo)}>
          <Film size={16} /> {video ? "重新生成" : "生成影片"}
        </button>
        {busy && <button className="secondary-button" onClick={() => job.current?.abort()}>取消錄影</button>}
      </div>
    </dialog>
  );
}
