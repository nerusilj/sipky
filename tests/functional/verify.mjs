import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
const path=process.argv[2]??'outputs/qa/functionality-fixes-20261222/ui-report.json';
const report=JSON.parse(readFileSync(path,'utf8')),checks=[];
function check(label,ok){checks.push({label,ok:!!ok});}
const item=name=>report.cases.find(c=>c.name===name);
check('Pouze izolovaný origin',report.origin==='http://127.0.0.1:1462');
check('Žádná chyba průchodu',report.errors.length===0);
check('Všech 25 scénářů bylo dokončeno',report.cases.length===25);
const names=item('Historické identity stejného jména')?.options.filter(p=>p.value.startsWith('pavel-'))??[];
check('Shodná jména mají různé popisky',names.length===2&&new Set(names.map(p=>p.label)).size===2);
const profile=item('Profil 301: výchozí celkový pohled');
check('Profil 301 je čitelný bez přepnutí skóre',profile?.before==='150,5'&&profile.after==='150,5'&&profile.completedLegs===1);
const killer=item('Význam obnovených životů v archivu Killeru');
check('Archiv i živý Killer zobrazují obnovu',killer?.storedRestored===2&&killer.archiveSaysRestored&&killer.liveSaysRestored);
const review=item('Vratné vyřazení přes detail zápasu');
check('Vyřazený leg nezvyšuje průměr',review?.excludedAverage==='—');
check('Vrácený leg obnoví správný průměr',review?.returnedAverage==='150,5');
check('Původní replay a obě události jsou zachované',review?.replayPreserved&&review.events.length===2&&review.events[0].excluded&&!review.events[1].excluded);
for(const name of ['X01','Cricket','Shooter','Killer']){
 const c=item(`${name}: Zpět při tahu bota`);
 check(`${name}: pauza po Zpět`,c?.after.paused&&c.after.current===0&&c.next==='Pokračovat s botem'&&!!c.hint);
}
const bots=report.cases.filter(c=>c.name==='Shooter: pauza Zpět přes dialog a Nastavení');
check('Osm kombinací varianty / losu / času',bots.length===8&&new Set(bots.map(c=>`${c.variant}/${c.roulette}/${c.seconds}`)).size===8);
for(const c of bots){
 check(`Shooter ${c.variant}/${c.roulette}/${c.seconds}: Zpět čeká`,c.afterUndo.paused&&c.afterUndo.darts===0);
 check(`Shooter ${c.variant}/${c.roulette}/${c.seconds}: návrat čeká`,c.afterReturn.paused&&c.afterReturn.darts===0&&c.label==='Pokračovat s botem');
 check(`Shooter ${c.variant}/${c.roulette}/${c.seconds}: tlačítko pokračuje`,c.explicitResumeWorks);
}
check('Poškozená záloha nemění profily',item('Poškozená záloha v UI nic nemění')?.playersPreserved);
const restore=item('Obnova profilů a nastavení přes UI');
check('Obnova přidá profil a uchová zálohu',restore?.beforeBackupExists&&restore.players.some(p=>p.name==='Přenesený profil'));
const protectedRestore=item('Obnova chráněného registru vyžaduje výslovné nahrazení');
check('Chráněná obnova vyžaduje potvrzené nahrazení',protectedRestore?.guarded&&!protectedRestore.readOnly&&protectedRestore.rawOriginalPreserved);
const audio=item('Rychlé přepnutí TV na PC');
check('Herní menu přepne TV na PC',audio?.before.includes('Výstup: TV')&&audio.after.includes('Výstup: počítač'));
for(const mode of ['cricket','shooter','killer']){
 const c=report.cases.find(c=>c.name==='Dlouhodobý profil ostatních her'&&c.mode===mode);
 check(`${mode}: přehled a vývoj`,c?.metrics.length===4&&c.hasTrends);
}
const result={at:new Date().toISOString(),observedAt:report.at,origin:report.origin,scenarios:report.cases.length,passed:checks.filter(c=>c.ok).length,failed:checks.filter(c=>!c.ok),checks,
 limits:['Umělá data a skutečný browserový App; nejde o nové EXE.','Soubor obnovy byl vytvořený diagnostikou, nativní dialog nebyl použitý.','TV výstup v rychlém menu byl nahrazený; nejde o fyzický Chromecast.','Úplné dokončené hry pro výpočty ostatních režimů ověřují Node testy; UI ukazuje i nedokončené hry.']};
writeFileSync(join(dirname(path),'ui-verification.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({scenarios:result.scenarios,passed:result.passed,failed:result.failed}));
if(result.failed.length)process.exitCode=1;
