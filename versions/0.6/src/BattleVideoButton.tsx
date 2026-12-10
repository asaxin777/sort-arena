import { useLanguage } from "./language";
import { Film } from "lucide-react";

export function BattleVideoButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  const { t } = useLanguage();
  return <button type="button" className="battle-video-button" onClick={onClick} disabled={disabled}>
    <Film size={17} /> {t("影片生成")}
  </button>;
}
