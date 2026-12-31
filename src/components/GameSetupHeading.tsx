import type { GameMode } from '../game/activeGame.ts';
import { GAME_MODE_LABELS } from '../game/lastPlayed.ts';

const descriptions: Record<GameMode, string> = {
  x01: 'Vyberte počáteční skóre, hráče a pravidla.',
  cricket: 'Zvolte bodování a variantu čísel, která budete zavírat.',
  shooter: 'Zasáhněte vylosovaný cíl a nasbírejte nejvíc bodů.',
  killer: 'Staňte se Killerem, ubírejte soupeřům životy a zůstaňte poslední ve hře.',
};

/** Jedno hlavní záhlaví přípravy; přepínání režimů zůstává pod ním. */
export default function GameSetupHeading({ mode }: { mode?: GameMode }) {
  return <div className="page-heading"><div><h1>{mode ? `Nová hra ${GAME_MODE_LABELS[mode]}` : 'Hra'}</h1>
    <p>{mode ? descriptions[mode] : 'Vyberte herní režim, hráče a pravidla.'}</p></div></div>;
}
