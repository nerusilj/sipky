import {useState} from 'react';
import DisclosureSection from './DisclosureSection.tsx';
import InlineNotice from './InlineNotice.tsx';
import Toggle from './Toggle.tsx';
import {getPlayersSnapshot,reloadPlayers,restorePlayers,usePlayers,flushPlayerWrites} from '../players/players.ts';
import {decodeProfileBackup,planProfileRestore,profileBackup} from '../players/profileBackup.ts';
import type {ProfileBackup} from '../players/profileBackup.ts';
import {preparePreferencesRestore} from '../settings.ts';
import {saveDownload} from '../statistics/archiveStore.ts';
import {boardConnection} from '../connection.ts';
import {isAutodartsEnabled} from '../settings.ts';

export default function ProfileBackupPanel({gameRunning}:{gameRunning:boolean}) {
  const {players,loaded,readOnly,pending}=usePlayers();
  const [backup,setBackup]=useState<ProfileBackup>(),[replace,setReplace]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  let plan:ReturnType<typeof planProfileRestore>|undefined,conflict='';
  try {if(backup)plan=planProfileRestore(players,backup.players,replace);}catch(e){conflict=String(e);}
  const disabled=gameRunning||busy||!loaded;
  async function restore() {
    if(!backup||!plan||disabled||readOnly&&!replace)return;
    setBusy(true);setError('');setNotice('');
    let prepared:ReturnType<typeof preparePreferencesRestore>|undefined;
    try {
      const current=getPlayersSnapshot();
      const next=planProfileRestore(current.players,backup.players,replace);
      localStorage.setItem('sipky.profiles.beforeRestore',JSON.stringify(profileBackup(current.players)));
      prepared=preparePreferencesRestore(backup.preferences);
      const path=await restorePlayers(next.players);
      prepared.publish();prepared=undefined;
      if(isAutodartsEnabled())boardConnection.start();else boardConnection.disconnect();
      setBackup(undefined);setNotice(`Hráči a uživatelské volby obnovené. Původní hráči: ${path}`);
    }catch(e){let text=String(e);try{prepared?.rollback();}catch(rollback){text+=` Nastavení nelze vrátit: ${String(rollback)}`;}setError(text);}
    finally{setBusy(false);}
  }
  return <DisclosureSection title="Záloha hráčů a nastavení" className="settings-disclosure card" bodyClassName="settings-panel-body form-controls compact-controls" overview="Přenos profilů a uživatelských voleb">
    <p>Záloha zachovává ID hráčů, profily a volby zvuku, zobrazení a automatiky. Historii her zálohujte samostatně ve Statistikách. Adresu terče, připojení TV a poslední sestavu nastavte na novém počítači zvlášť.</p>
    {gameRunning&&<InlineNotice>Obnovu lze provést až po ukončení hry.</InlineNotice>}
    <div className="archive-actions"><button className="ui-button secondary" disabled={disabled||readOnly||!!pending} onClick={()=>{
      setBusy(true);setError('');void flushPlayerWrites().then(()=>saveDownload('sipky-hraci-a-nastaveni.json',JSON.stringify(profileBackup(getPlayersSnapshot().players),null,2))).catch(e=>setError(String(e))).finally(()=>setBusy(false));
    }}>Exportovat hráče a nastavení</button>
    <button className="ui-button secondary" disabled={disabled} onClick={()=>{try{const json=localStorage.getItem('sipky.profiles.beforeRestore');if(!json)throw Error('Zatím nebyla provedena žádná obnova.');decodeProfileBackup(json);saveDownload('sipky-stav-pred-obnovou.json',json);}catch(e){setError(String(e));}}}>Exportovat stav před poslední obnovou</button>
    <label className="ui-button secondary archive-import">Načíst zálohu<input type="file" accept="application/json,.json" disabled={disabled||!!pending} onChange={event=>{
      const file=event.target.files?.[0];event.target.value='';if(!file)return;
      setError('');setNotice('');setBackup(undefined);setReplace(false);
      if(file.size>2*1024*1024){setError('Záloha je příliš velká (nejvýše 2 MiB).');return;}
      setBusy(true);void file.text().then(text=>setBackup(decodeProfileBackup(text))).catch(e=>setError(String(e))).finally(()=>setBusy(false));
    }}/></label>
    <button className="ui-button secondary" disabled={disabled||!!pending} onClick={()=>{setBusy(true);setError('');void reloadPlayers().catch(e=>setError(String(e))).finally(()=>setBusy(false));}}>Znovu načíst hráče</button></div>
    {backup&&<div className="archive-panel card"><h3>Náhled obnovy</h3><p>Záloha z {new Date(backup.exportedAt).toLocaleString('cs-CZ')} · {backup.players.length} hráčů. Uživatelské volby se nahradí hodnotami ze zálohy.</p>
      <Toggle checked={replace} onChange={setReplace} disabled={disabled}>Nahradit celou evidenci hráčů</Toggle>
      {readOnly&&<InlineNotice>Původní evidence je chráněná po chybě načtení. Obnova vyžaduje výslovné nahrazení celé evidence. Původní soubor se nejprve uloží do zálohy.</InlineNotice>}
      <p>{replace?'Profily mimo zálohu se odeberou z evidence. Historie zůstane zachovaná.':'Existující ID se aktualizují; další profily zůstanou. Různá ID se podle jména neslučují.'}</p>
      {plan&&<><p>Přidat {plan.added} · změnit {plan.changed} · odebrat {plan.removed}.</p><ul>{backup.players.map(p=><li key={p.id}>{p.name} · <code>{p.id}</code></li>)}</ul></>}
      {conflict&&<InlineNotice tone="error">{conflict}</InlineNotice>}
      <div className="archive-actions"><button className="ui-button primary" disabled={disabled||!plan||readOnly&&!replace} onClick={()=>void restore()}>Obnovit hráče a nastavení</button><button className="ui-button secondary" disabled={busy} onClick={()=>setBackup(undefined)}>Zrušit</button></div>
    </div>}
    {error&&<InlineNotice tone="error">{error}</InlineNotice>}{notice&&<InlineNotice tone="success">{notice}</InlineNotice>}
  </DisclosureSection>;
}
