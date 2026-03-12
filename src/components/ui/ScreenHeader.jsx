import { MiniTile } from "./MiniTile";

export const ScreenHeader = ({ subtitle }) => (
  <div className="mb-5 flex items-end justify-between">
    <div>
      <div className="text-[10px] uppercase tracking-[0.35em] text-zinc-600">Screen</div>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">{subtitle}</h2>
    </div>
    <MiniTile />
  </div>
);
