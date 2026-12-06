import type { GameMode } from '../game/activeGame.ts';
import { TileBoard } from './Icons.tsx';

const MODES = [
  { id: 'x01', title: 'X01', subtitle: 'Odpočítávání do nuly' },
  { id: 'cricket', title: 'Cricket', subtitle: 'Zavírání čísel a bodování' },
  { id: 'shooter', title: 'Shooter', subtitle: 'Zasáhni vylosované číslo' },
  { id: 'killer', title: 'Killer', subtitle: 'Vyřazuj soupeře a přežij' },
] as const;

export default function GameModeCards({ onSelect, selected, compact = false, disabled = false }: {
  onSelect: (mode: GameMode) => void;
  selected?: GameMode;
  compact?: boolean;
  disabled?: boolean;
}) {
  return <div className={`modes${compact ? ' mode-picker--compact' : ''}`} role="group" aria-label={compact ? 'Přepnout hru' : 'Vybrat hru'}>
    {MODES.map(mode => {
      const active = selected === mode.id;
      return <button key={mode.id} type="button" className={`mode-tile ${mode.id}`} data-game-mode={mode.id}
        disabled={disabled} aria-pressed={compact ? active : undefined}
        title={`${compact ? 'Příprava hry' : 'Nová hra'} ${mode.title}`}
        onClick={() => { if (!disabled && !active) onSelect(mode.id); }}>
        <TileBoard /><div className="mode-tile-copy">
          <strong>{mode.title}</strong>{!compact && <span>{mode.subtitle}</span>}
        </div>
      </button>;
    })}
  </div>;
}
