import { useLanguage } from "./language";
import { useRef } from "react";
import { ArrowUpRight, History, X } from "lucide-react";

const VERSIONS = [
  { version: "0.6", path: "0.6/", summary: "加入五級排序評價、語言和字體切換，以及影片輸出設定。" },
  { version: "0.5", path: "0.5/", summary: "自訂排序程式可試跑參賽，手機首屏可看雙側比賽。" },
  { version: "0.4", path: "0.4/", summary: "加入八種同屏比較、多種圖表、圖片排序、自訂配色和影片匯出。" },
  { version: "0.3", path: "0.3/", summary: "節慶主題會改變介面與長條造型，並加入六種音效。" },
  { version: "0.2", path: "0.2/", summary: "可從八種演算法中選兩種來比較。" },
  { version: "0.1", path: "", summary: "以同一組資料比較快速排序和氣泡排序。" },
];

export function VersionUpdates() {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button type="button" className="versions-trigger" aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}>
        <History size={16} />
        <span>{t("版本更新")}</span>
      </button>
      <dialog className="versions-dialog" ref={dialog} aria-labelledby="versions-title">
        <header>
          <h2 id="versions-title"><History size={20} /> {t("版本更新")}</h2>
          <button type="button" className="icon-button" aria-label="關閉版本更新"
            onClick={() => dialog.current?.close()}><X size={18} /></button>
        </header>
        <ol>
          {VERSIONS.map(({ version, path, summary }, index) => (
            <li key={version}>
              <span className="version-label">{version}</span>
              <p>{summary}</p>
              {index === 0 ? <span className="version-current" aria-current="true">目前</span> :
                <a href={`https://asaxin777.github.io/sort-arena/${path}`} aria-label={`開啟版本 ${version}`}><ArrowUpRight size={15} /></a>}
            </li>
          ))}
        </ol>
      </dialog>
    </>
  );
}
