import SegmentedControl from './SegmentedControl.tsx';
import { BOT_LEVELS, BOT_PLAYERS } from '../game/bots.ts';
import AvatarPicker from './AvatarPicker.tsx';
import PlayerAvatar from './PlayerAvatar.tsx';
import type { AvatarId } from '../players/avatars.ts';
import { useEffect, useRef, useState } from 'react';
import { CheckIcon, PlusIcon, SearchIcon } from './Icons.tsx';
import { DialogFooter, DialogHeader } from './DialogLayout.tsx';
import InlineNotice from './InlineNotice.tsx';
import { EmptyState, LoadingState } from './ContentState.tsx';
import StatusIcon from './StatusIcon.tsx';
import PlayerName from './PlayerName.tsx';
import { MAX_NAME_LENGTH, nameError, normalizeName } from '../players/playerList.ts';
import { createPlayer, usePlayers } from '../players/players.ts';

const searchKey = (value: string) => normalizeName(value).normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('cs');

export default function GamePlayerDialog({ selected, limit, onAdd, onClose }: {
  selected: readonly string[]; limit: number; onAdd: (id: string) => void; onClose: () => void;
}) {
  const { players, loaded, readOnly, error } = usePlayers();
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<'players' | 'bots'>('players');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [createError, setCreateError] = useState('');
  const [avatarId, setAvatarId] = useState<AvatarId>('neutral');
  const [color, setColor] = useState<string>();
  const name = normalizeName(query);
  const full = selected.length >= limit;
  const matches = [...players].filter(player => searchKey(player.name).includes(searchKey(query)))
    .sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  const canCreate = !!name && !nameError(players, name);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    search.current?.focus();
    return () => { element?.close(); };
  }, []);
  const close = () => { dialog.current?.close(); onClose(); };
  function add(player: { id: string; name: string }) {
    if (full || selected.includes(player.id)) return;
    onAdd(player.id);
    setQuery('');
    setAvatarId('neutral');
    setColor(undefined);
    setCreateError('');
    setNotice(`Hráč ${player.name} byl přidán do hry.`);
    search.current?.focus();
  }
  function create() {
    if (full || readOnly || !canCreate) return;
    try {
      const player = createPlayer(name, avatarId, undefined, color);
      add(player);
    } catch (error) { setCreateError(error instanceof Error ? error.message : String(error)); }
  }
  return <dialog ref={dialog} id="game-player-dialog" className="app-dialog game-player-dialog compact-controls" aria-labelledby="game-player-title"
    aria-describedby="game-player-hint" onCancel={event => { event.preventDefault(); close(); }}>
    <DialogHeader titleId="game-player-title" title="Přidat hráče" descriptionId="game-player-hint" description="Přidejte hráče nebo bota do sestavy."
      closeLabel="Zavřít výběr hráčů" closeTitle="Zavřít" onClose={close} />
    <div className="dialog-body player-picker-body">
    <SegmentedControl className="player-picker-tabs" label="Typ soupeře" value={tab} onChange={setTab}
      options={[{ value: 'players', label: 'Hráči' }, { value: 'bots', label: 'Bot' }]} />
    {tab === 'players' && <div className="player-picker-search"><SearchIcon size={21} /><input ref={search} type="search" value={query} maxLength={MAX_NAME_LENGTH}
      aria-label="Vyhledat nebo vytvořit hráče" placeholder="Vyhledat nebo vytvořit hráče" autoComplete="off"
      onChange={event => { setQuery(event.target.value); setCreateError(''); setNotice(''); }} /></div>}
    {tab === 'players' && error && <InlineNotice tone="error" className="player-picker-error">{error}</InlineNotice>}
    {tab === 'players' && createError && <InlineNotice tone="error" className="player-picker-error">{createError}</InlineNotice>}
    <div className="player-picker-list" role="region" aria-label={tab === 'bots' ? 'Dostupní boti' : 'Dostupní hráči'} tabIndex={0}>
      {tab === 'bots' ? <ul className="bot-picker-list" aria-label="Obtížnost bota">{BOT_LEVELS.map((level, index) => {
        const bot = BOT_PLAYERS[index], added = selected.includes(bot.id);
        return <li key={level.id} className={added ? 'is-added' : ''}>
          <div className="bot-picker-description"><PlayerName {...bot} avatarSeed={bot.id} avatarSize={36} /><span><strong>{level.label}</strong> · {level.description}</span></div>
          <button className={`ui-button ui-button--fixed ${added ? 'player-picker-added' : ''}`} disabled={added || full} aria-label={`Přidat bota: ${level.label}`} onClick={() => add(bot)}>
            {added ? <><CheckIcon size={18} />Ve hře</> : <><PlusIcon size={18} />Přidat</>}
          </button>
        </li>;
      })}</ul> : <>

      {!loaded ? <LoadingState>Načítám hráče…</LoadingState> : <>
        {matches.length > 0 && <ul aria-label="Seznam hráčů">{matches.map(player => {
          const added = selected.includes(player.id);
          return <li key={player.id} className={added ? 'is-added' : ''}>
            <PlayerName {...player} avatarSeed={player.id} avatarSize={36} />
            <button className={`ui-button ui-button--fixed ${added ? 'player-picker-added' : ''}`} disabled={added || full}
              aria-label={added ? `${player.name} je ve hře` : `Přidat hráče ${player.name}`} onClick={() => add(player)}>
              {added ? <><CheckIcon size={18} />Ve hře</> : <><PlusIcon size={18} />Přidat</>}
            </button>
          </li>;
        })}</ul>}
        {!matches.length && !error && <EmptyState compact announce description={name ? 'Žádný hráč neodpovídá hledání.' : 'Zatím tu nejsou žádní hráči. Napište jméno a vytvořte prvního.'} />}
        {canCreate && <div className="player-picker-new">
          <div className="player-picker-create"><div className="new-player-identity"><PlayerAvatar player={{ name, avatarColor: color, avatarId }} size={36} /><div><strong>{name}</strong><span>Nový hráč</span></div></div>
            <button className="ui-button" disabled={readOnly || full} onClick={create}><PlusIcon size={18} />Vytvořit a přidat</button></div>
          <AvatarPicker name={name} value={avatarId} onChange={setAvatarId} color={color} onColorChange={setColor} disabled={readOnly || full} />
        </div>}
      </>}
      </>}
    </div>
    </div>
    <DialogFooter><div className="player-picker-count-wrap"><span className="player-picker-count">Ve hře <strong>{selected.length}<span> / {limit}</span></strong></span>
      <p role="status" aria-live="polite" className={`picker-feedback${full ? ' is-warning' : ''}`}>{(full || notice) && <>
        <StatusIcon size={14} tone={full ? 'warning' : 'success'} />{full ? `Ve hře může být nejvýše ${limit} hráčů.` : notice}
      </>}</p></div>
      <button className="ui-button ui-button--fixed primary" onClick={close}>Hotovo</button>
    </DialogFooter>
  </dialog>;
}
