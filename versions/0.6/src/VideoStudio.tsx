import { useLanguage } from "./language";
import { useEffect, useRef, useState } from "react";
import { Download, Film, X } from "lucide-react";
import { MAX_SOUND_VOLUME, SOUND_PRESETS, SortAudio, type SoundPreset } from "./audio";
import { canRecordVideo, recordRace, supportsVideoFormat, VIDEO_RESOLUTIONS, type VideoFormat, type VideoLane, type VideoResolution } from "./video";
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
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const job = useRef<AbortController | null>(null);
  const objectUrl = useRef("");
  const [lengthPreset, setLengthPreset] = useState("10");
  const [manualSeconds, setManualSeconds] = useState("10");
  const [format, setFormat] = useState<VideoFormat>("auto");
  const [resolution, setResolution] = useState<VideoResolution>("high");
  const [videoPreset, setVideoPreset] = useState(preset);
  const [videoVolume, setVideoVolume] = useState(Math.round(volume * 100));
  const previewAudio = useRef<SortAudio | null>(null);
  const [portrait, setPortrait] = useState(true);
  const [audio, setAudio] = useState(sound);
  const [progress, setProgress] = useState<number | null>(null);
  const [video, setVideo] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState("");
  const supported = canRecordVideo();
  const busy = progress !== null;
  const finalizing = progress === 1;
  const rawSeconds = lengthPreset === "custom" ? manualSeconds.trim() : lengthPreset;
  const seconds = Number(rawSeconds);
  const validSeconds = /^\d+$/.test(rawSeconds) && seconds >= 1 && seconds <= 30;
  const [wide, short] = VIDEO_RESOLUTIONS[resolution];

  async function testSound() {
    const audio = previewAudio.current ??= new SortAudio();
    audio.setPreset(videoPreset);
    audio.setVolume(videoVolume / 100);
    if (await audio.enable()) audio.preview();
    else setError("目前無法試聽音效。");
  }

  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
    return () => {
      job.current?.abort();
      job.current = null;
      previewAudio.current?.dispose();
      previewAudio.current = null;
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = "";
    };
  }, []);

  async function generate() {
    if (job.current || !validSeconds || (chart.view === "photo" && !chart.photo)) return;
    previewAudio.current?.stop();
    const controller = new AbortController();
    job.current = controller;
    setError("");
    setProgress(0);
    try {
      const recording = await recordRace(entries, seed, chart, { seconds, portrait, audio, preset: videoPreset, volume: videoVolume / 100, format, resolution },
        controller.signal, setProgress);
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(recording.blob);
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = url;
      setVideo({ url, name: `sort-arena-0.6.${recording.extension}` });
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
    <dialog ref={dialog} className="video-studio" data-recording={busy} aria-labelledby="video-title" onClose={onClose}>
      <header>
        <h2 id="video-title"><Film size={20} /> {t("影片工作室")}</h2>
        <button className="icon-button" aria-label={t("關閉影片工作室")} onClick={() => dialog.current?.close()}>
          <X size={18} />
        </button>
      </header>
      <p>{t("完整競賽會自動縮放到所選秒數。")} · {entries.length} {t("場排序")}</p>
      <div className="video-options">
        <label>
          {t("影片版型")}
          <select value={portrait ? "portrait" : "landscape"} disabled={busy}
            onChange={event => setPortrait(event.target.value === "portrait")}>
            <option value="portrait">{t("直式 9:16")}</option>
            <option value="landscape">{t("橫式 16:9")}</option>
          </select>
        </label>
        <label>
          {t("影片長度")}
          <select value={lengthPreset} disabled={busy} onChange={event => setLengthPreset(event.target.value)}>
            {[3, 5, 10, 15, 20, 25, 30].map(value => <option key={value} value={value}>{t("{count} 秒", { count: value })}</option>)}
            <option value="custom">{t("自訂秒數")}</option>
          </select>
        </label>
        {lengthPreset === "custom" && <label>{t("自訂影片秒數")}
          <input type="number" inputMode="numeric" min={1} max={30} step={1}
            value={manualSeconds} disabled={busy} aria-invalid={!validSeconds}
            onChange={event => setManualSeconds(event.target.value)} />
        </label>}
        <label>{t("影片格式")}
          <select aria-label={t("影片格式")} value={format} disabled={busy} onChange={event => setFormat(event.target.value as VideoFormat)}>
            <option value="auto">{t("自動選擇")}</option>
            <option value="mp4" disabled={!supportsVideoFormat("mp4")}>MP4</option>
            <option value="webm" disabled={!supportsVideoFormat("webm")}>WebM</option>
          </select>
        </label>
        <label>{t("畫素")}
          <select aria-label={t("畫素")} value={resolution} disabled={busy} onChange={event => setResolution(event.target.value as VideoResolution)}>
            <option value="small">{t("低 · 360p")}</option>
            <option value="medium">{t("中 · 540p")}</option>
            <option value="high">{t("高 · 1280 px（原版）")}</option>
          </select>
        </label>
        <span className="video-dimensions">{portrait ? short : wide} × {portrait ? wide : short} px</span>
      </div>
      {lengthPreset === "custom" && !validSeconds && <p className="studio-error">{t("請輸入 1～30 秒的整數。")}</p>}
      <label className="video-audio">
        <input type="checkbox" checked={audio} disabled={busy} onChange={event => setAudio(event.target.checked)} />
        {t("加入排序音效")}
        {entries.length > 2 && <small>{t("（第一組資料的前兩種演算法）")}</small>}
      </label>
      {audio && <div className="video-sound-options">
        <label>{t("影片音效風格")}
          <select value={videoPreset} disabled={busy} onChange={event => setVideoPreset(event.target.value as SoundPreset)}>
            {SOUND_PRESETS.map(option => <option key={option.id} value={option.id}>{t(option.label)}</option>)}
          </select>
        </label>
        <label>{t("影片音量")} {videoVolume}%
          <input type="range" min={0} max={MAX_SOUND_VOLUME} value={videoVolume} disabled={busy}
            onChange={event => setVideoVolume(Number(event.target.value))} />
        </label>
        <button type="button" className="secondary-button" onClick={() => void testSound()} disabled={busy}>{t("試聽")}</button>
      </div>}
      {busy && (
        <div className="video-progress" role="status" aria-live="off">
          <progress value={finalizing ? undefined : progress} max={1} aria-label={t("影片生成進度")} />
          <span>{finalizing ? t("編碼收尾中…") : `${Math.round(progress * 100)}%`}</span>
        </div>
      )}
      {!supported && <p role="status">{t("這個瀏覽器目前無法生成影片。")}</p>}
      {chart.view === "photo" && !chart.photo && <p role="status">{t("請等待圖片載入，或選擇一張其他圖片。")}</p>}
      {error && <p className="studio-error" role="alert">{t(error)}</p>}
      {video && (
        <div className="video-result">
          <video src={video.url} controls playsInline aria-label={t("排序影片預覽")} />
          <a className="studio-download" href={video.url} download={video.name}><Download size={16} /> {t("下載影片")}</a>
        </div>
      )}
      <div className="video-actions">
        <button className="secondary-button apply-button" onClick={generate}
          disabled={!supported || busy || !validSeconds || (chart.view === "photo" && !chart.photo)}>
          <Film size={16} /> {t(video ? "重新生成" : "生成影片")}
        </button>
        {busy && <button className="secondary-button" onClick={() => job.current?.abort()}>{t("取消錄影")}</button>}
      </div>
    </dialog>
  );
}
