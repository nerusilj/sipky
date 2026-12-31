import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { televisionAudioWarmup } from '../cast/audioWarmup.ts';
import Toggle from './Toggle.tsx';
import { LoadingState } from './ContentState.tsx';

export default function SetupPlayersPanel({ loaded, count, randomOrder, onRandomOrder, children, selectedPlayers }: {
  loaded: boolean;
  count: number;
  randomOrder: boolean;
  onRandomOrder: (value: boolean) => void;
  children: ReactNode;
  selectedPlayers?: readonly { name: string; bot?: unknown }[];
}) {
  const selectionKey = JSON.stringify(selectedPlayers?.map(p => ({ name: p.name, bot: !!p.bot })) ?? []);
  useEffect(() => {
    televisionAudioWarmup.select(JSON.parse(selectionKey));
    return () => televisionAudioWarmup.select(undefined);
  }, [selectionKey]);
  return <section className={`settings-card card setup-section setup-players-panel${count >= 4 ? ' setup-players-panel--many' : ''}`} aria-label="Hráči">
    <div className="setup-players">
      {loaded ? children : <LoadingState inline>Načítám hráče…</LoadingState>}
    </div>
    <div className="setup-random-order">
      <Toggle checked={randomOrder} disabled={!loaded} onChange={onRandomOrder}>Náhodné pořadí</Toggle>
    </div>
  </section>;
}
