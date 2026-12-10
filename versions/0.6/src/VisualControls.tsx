import { useLanguage } from "./language";
import { useRef } from "react";
import { AudioLines, ChartNoAxesColumn, CircleDot, Grid2X2, ImagePlus, Orbit, Palette, Shuffle, Upload } from "lucide-react";
import { VIEW_MODES, type PaletteMode, type Palette as Colors, type ViewMode } from "./visuals";

const VIEW_ICONS = { bars: ChartNoAxesColumn, wheel: CircleDot, spiral: Orbit, scatter: AudioLines, photo: Grid2X2 };
const COLOR_FIELDS: { key: keyof Colors; label: string }[] = [
  { key: "low", label: "低值" }, { key: "high", label: "高值" },
  { key: "active", label: "操作高亮" }, { key: "background", label: "圖表背景" },
];

type Props = {
  view: ViewMode;
  setView: (view: ViewMode) => void;
  running: boolean;
  paletteMode: PaletteMode;
  setPaletteMode: (mode: PaletteMode) => void;
  colors: Colors;
  setColor: (key: keyof Colors, value: string) => void;
  photoSide: number;
  setPhotoSide: (side: number) => void;
  shufflePhoto: () => void;
  photoName: string;
  photoError: string;
  loadPhoto: (file: File) => void;
  useDemo: () => void;
};

export function VisualControls(props: Props) {
  const { t } = useLanguage();
  const file = useRef<HTMLInputElement>(null);
  return (
    <section id="arena-settings" className="visual-studio" aria-label={t("視覺工作室")}>
      <div className="studio-heading">
        <h2><Palette size={17} /> {t("視覺工作室")}</h2>
      </div>
      <div className="shape-picker" role="group" aria-label={t("視覺模式")}>
        {VIEW_MODES.map(({ id, label }) => {
          const Icon = VIEW_ICONS[id];
          return <button key={id} type="button" aria-pressed={props.view === id}
            disabled={props.running && ((id === "photo") !== (props.view === "photo"))}
            onClick={() => props.setView(id)}>
            <Icon size={19} /> {t(label)}
          </button>;
        })}
      </div>
      <div className="studio-settings">
        <label className="studio-palette">
          {t("圖表配色")}
          <select value={props.paletteMode} onChange={event => props.setPaletteMode(event.target.value as PaletteMode)}>
            <option value="theme">{t("跟隨主題")}</option>
            <option value="aurora">{t("極光漸層")}</option>
            <option value="sunset">{t("餘暉")}</option>
            <option value="ocean">{t("海藍")}</option>
            <option value="candy">{t("糖果")}</option>
            <option value="custom">{t("自訂配色")}</option>
          </select>
        </label>
        <div className="studio-swatches" aria-hidden="true">
          {COLOR_FIELDS.map(({ key }) => <i key={key} style={{ background: props.colors[key] }} />)}
        </div>
        {props.paletteMode === "custom" && (
          <div className="studio-custom-colors">
            {COLOR_FIELDS.map(({ key, label }) => (
              <label key={key}>
                <input type="color" value={props.colors[key]} onChange={event => props.setColor(key, event.target.value)} />
                {t(label)}
              </label>
            ))}
          </div>
        )}
      </div>
      {props.view === "photo" && (
        <div className="photo-toolbox">
          <div className={props.photoName ? "photo-preview-name" : "photo-preview-name is-demo"}><ImagePlus size={16} /> <span>{props.photoName || t("示範圖片")}</span></div>
          <button type="button" className="secondary-button" disabled={props.running} onClick={() => file.current?.click()}>
            <Upload size={14} /> {t("選擇圖片")}
          </button>
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
            aria-label={t("上傳排序圖片")} hidden onChange={event => {
              const selected = event.target.files?.[0];
              if (selected) props.loadPhoto(selected);
              event.target.value = "";
            }} />
          <label>{t("拼片數")}
            <select value={props.photoSide} disabled={props.running}
              onChange={event => props.setPhotoSide(+event.target.value)}>
              <option value={4}>4 × 4</option>
              <option value={6}>6 × 6</option>
              <option value={8}>8 × 8</option>
            </select>
          </label>
          <button type="button" className="secondary-button" disabled={props.running} onClick={props.shufflePhoto}>
            <Shuffle size={14} /> {t("打散圖片")}
          </button>
          {props.photoName && <button type="button" className="text-button" disabled={props.running} onClick={props.useDemo}>{t("恢復示範圖")}</button>}
          {props.photoError && <p className="studio-error" role="alert">{t(props.photoError)}</p>}
        </div>
      )}
    </section>
  );
}
