import {readFileSync,writeFileSync} from 'node:fs';
const dir=new URL('../../outputs/qa/design-check/',import.meta.url),read=n=>JSON.parse(readFileSync(new URL(n,dir),'utf8').replace(/^\uFEFF/,''));
const r=read('measurements.json'),sets=r.children,checks=[];
const check=(label,ok,details)=>checks.push({label,ok,details});
const size=e=>({w:e.width,h:e.height}),near=(a,b)=>Math.abs(a-b)<.6;
for(const v of sets){
 const name=`${v.viewport.width}×${v.viewport.height}`,get=n=>v.cases.find(c=>c.name===n),els=(n,s)=>get(n).elements[s];
 check(name+' bez výjimek a všechny stavy',v.cases.length===44&&!v.errors.length,{cases:v.cases.length,errors:v.errors});
 for(const c of v.cases){check(name+' '+c.name+' bez vodorovného přetečení',c.body.scrollWidth<=c.body.width+1);}
 check(name+' stránky mají pouze vnitřní svislý posuvník',v.cases.filter(c=>['statistics','statisticsFilters','profile','settings'].includes(c.name)).every(c=>c.body.scrollHeight<=c.body.height+1));
 check(name+' jediný hlavní nadpis přípravy', ['X01','Cricket','Shooter','Killer'].every(m=>els(m+':setup','h1').length===1&&els(m+':setup','h1')[0].text===`Nová hra ${m}`&&els(m+':setup','.page-heading p').length===1));
 const expected=v.viewport.width<=760?'20px':'22px';
 check(name+' společná velikost herních jmen', ['X01','Cricket','Shooter','Killer'].every(m=>els(m+':game:2','.game-player-name').length===2&&els(m+':game:2','.game-player-name').every(e=>e.size===expected)),{expected});
 check(name+' bílé aktivní jméno', ['X01','Cricket','Shooter','Killer'].every(m=>els(m+':game:2','.game-player-name')[0].color==='rgb(255, 255, 255)'));
 check(name+' jména X01 v řádcích a aktivním pohledu', ['X01:rows:8','X01:focus:8'].every(n=>els(n,'.game-player-name').every(e=>e.size===expected)));
 const picker=els('X01:picker','.ui-button').filter(e=>e.class.includes('ui-button--fixed'));
 check(name+' akce hráčů 104×40', picker.length===9&&picker.every(e=>near(e.width,104)&&near(e.height,40)),picker.map(size));
 check(name+' seznam hráčů 64 / 36 / 16 / hledání 40',els('X01:picker','.player-picker-list li').every(e=>e.height===64)&&els('X01:picker','.player-picker-list .player-avatar').every(e=>e.width===36)&&els('X01:picker','.player-picker-list .player-tag.plain').every(e=>e.size==='16px')&&els('X01:picker','.player-picker-search')[0].height===40);
 const cards=v.cases.filter(c=>/^Shooter:(game|keyboard):/.test(c.name)).flatMap(c=>c.elements['.score-card']);
 check(name+' Shooter 1/2/4/8 s klávesnicí i bez: meze a shodná výška',cards.every(e=>e.height>=270&&e.height<=360&&e.width<=480.5)&&new Set(cards.map(e=>e.height)).size===1,{heights:[...new Set(cards.map(e=>e.height))]});
 check(name+' stálý úzký přehled cíle nad posuvnou plochou',v.cases.filter(c=>/^Shooter:(game|keyboard):/.test(c.name)).every(c=>{
  const bar=c.elements['.shooter-target-summary'][0];return v.viewport.width>800?!bar:bar&&bar.y>=0&&bar.y+bar.height<=v.viewport.height&&bar.y+bar.height<=c.elements['.shooter-workspace'][0].y;
 }));
 const fields=els('statistics','select');
 check(name+' statistická pole ve společné kompaktní variantě',fields.length>=3&&fields.every(e=>e.height===40&&e.radius==='8px'&&e.background==='rgb(25, 30, 37)'));
 check(name+' rozbalování Statistik společnou komponentou',els('statistics','summary').every(e=>e.height>=56&&e.class==='section-disclosure-summary'));
 check(name+' společná barva podtržených voleb',v.cases.every(c=>c.elements['.segmented'].filter(e=>e.class.includes('segmented--underline')).every(e=>e.choice==='#86b9d6')));
 const metrics=els('statistics','.archive-metrics')[0];check(name+' první statistika viditelná bez posunu',metrics&&metrics.y+65<v.viewport.height,{firstMetricsY:metrics?.y});
 for(const item of v.checks)check(name+' '+item.label,item.ok);
}
const result={at:new Date().toISOString(),snapshots:sets.reduce((n,v)=>n+v.cases.length,0),passed:checks.filter(c=>c.ok).length,total:checks.length,failed:checks.filter(c=>!c.ok),checks,limits:['Místní zdrojový Chrome, nikoli nově sestavené EXE nebo fyzický Chromecast.']};
writeFileSync(new URL('ui-verification.json',dir),JSON.stringify(result,null,2));
console.log(JSON.stringify({snapshots:result.snapshots,passed:result.passed,total:result.total,failed:result.failed}));
if(result.failed.length)process.exitCode=1;
