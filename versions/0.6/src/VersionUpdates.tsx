import { useLanguage } from "./language";
import { useRef } from "react";
import { ArrowUpRight, History, X } from "lucide-react";

import { VERSIONS } from "./versionHistory";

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
          <button type="button" className="icon-button" aria-label={t("關閉版本更新")}
            onClick={() => dialog.current?.close()}><X size={18} /></button>
        </header>
        <ol>
          {VERSIONS.map(({ version, path, changes }, index) => (
            <li key={version} className="version-entry">
              <div className="version-heading">
                <h3 className="version-label">{version}</h3>
                {index === 0 ? <span className="version-current" aria-current="true">{t("目前")}</span> :
                  <a href={`https://asaxin777.github.io/sort-arena/${path}`} aria-label={t("開啟版本 {version}", { version })}><ArrowUpRight size={15} /></a>}
              </div>
              <ul className="version-changes">
                {changes.map(change => <li key={change}>{t(change)}</li>)}
              </ul>
            </li>
          ))}
        </ol>
      </dialog>
    </>
  );
}
