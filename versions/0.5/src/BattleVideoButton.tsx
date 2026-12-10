import { Film } from "lucide-react";

export function BattleVideoButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return <button type="button" className="battle-video-button" onClick={onClick} disabled={disabled}>
    <Film size={17} /> 影片生成
  </button>;
}
