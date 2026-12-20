import type { X01Statistics } from './x01Statistics.ts';
import { settingsLabel } from './x01Statistics.ts';

export function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  // U jmen z importu nesmí tabulkový procesor spustit vzorec.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
export function x01LegsCsv(stats: X01Statistics): string {
  const rows: unknown[][] = [['Hráč', 'Pravidla', 'Začátek zápasu UTC', 'Leg', 'Body', 'Započtené šipky', 'Evidované hody', 'Průměr na tři', 'Zavření', 'Výhra legu', 'Rozhoz v legu']];
  for (const l of stats.legs) rows.push([l.match.replay.game.players[l.player].name, settingsLabel(l.match), l.match.startedAt, l.leg,
    l.points, l.darts, l.recordedDarts, l.average === null ? '' : l.average.toFixed(2).replace('.', ','), l.closingVisit?.points, l.won ? 'Ano' : 'Ne', l.byBullOff ? 'Ano' : 'Ne']);
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
}
