import { Film } from "lucide-react";

export function BattleVideoButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="battle-video-button" onClick={onClick}>
    <Film size={17} /> 影片生成
  </button>;
}
