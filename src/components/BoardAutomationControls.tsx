import Toggle from './Toggle.tsx';

export default function BoardAutomationControls({ autoReset, onAutoReset, autoCalibration, onAutoCalibration }: {
  autoReset: boolean; onAutoReset: (value: boolean) => void;
  autoCalibration: boolean; onAutoCalibration: (value: boolean) => void;
}) {
  return <div className="board-automation-controls">
    <Toggle checked={autoReset} onChange={onAutoReset}
      description="Pokud stav Vyjímání šipek trvá déle než 5 sekund, provede se reset terče. Pokud zaseknutí trvá, následují až dva další pokusy s odstupem 5 sekund. Čekání na vyjmutí šipek se tím neomezuje. Reset může potvrdit odehrané kolo.">
      Automatický reset při zaseknutém vyjímání šipek</Toggle>
    <Toggle checked={autoCalibration} onChange={onAutoCalibration}
      description="Před novým zápasem, odvetou i každým dalším legem počká na prázdný terč, provede reset a potom kalibraci kamer. Hody, boti a časomíra počkají na dokončení obou kroků. Při potížích lze přípravu opakovat nebo přeskočit. Výchozí stav je vypnuto.">
      Resetovat a kalibrovat před každou hrou a legem</Toggle>
  </div>;
}
