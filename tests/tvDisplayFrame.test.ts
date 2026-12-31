import test from 'node:test';
import assert from 'node:assert/strict';
import { sameDisplayValue, sameTvDisplay } from '../src/cast/displayFrame.ts';
import { createGame, deriveState, makeDart } from '../src/game/x01.ts';
import { createShooter, deriveShooter, DEFAULT_SHOOTER_SETTINGS } from '../src/game/shooter.ts';
import { createCricket, deriveCricket } from '../src/game/cricket.ts';
import { createKiller, deriveKiller, DEFAULT_KILLER_SETTINGS } from '../src/game/killer.ts';
import { x01Display, shooterDisplay, cricketDisplay, killerDisplay } from '../src/cast/protocol.ts';
import type { CastSnapshot } from '../src/cast/protocol.ts';
const players = Array.from({length:8},(_,i)=>({id:String(i),name:`Hráč ${i}`,color:'#fff'}));
const base: CastSnapshot = {venue:'QA',boardVisible:true,autodartsEnabled:true,boardStatus:{tone:'green',label:'Připraven'}};
const clone = <T>(value:T):T => JSON.parse(JSON.stringify(value));
const shooter = deriveShooter(createShooter({...DEFAULT_SHOOTER_SETTINGS,seconds:5,timeFromFirstDart:true},players,42));
const running = (remainingMs:number):CastSnapshot => ({...base,game:shooterDisplay(shooter,{phase:'running',remainingMs})});

test('TV frame porovnává přesně JSON obsah včetně coords, odebraných klíčů a pořadí hráčů, bez mutací',()=>{
  const a={players:[{name:'A',coords:{x:.1,y:.2}},{name:'B'}],marks:[0,1,3]},copy=clone(a);
  assert.ok(sameDisplayValue(a,copy));assert.deepEqual(a,copy);
  for(const changed of[{...copy,marks:[0,2,3]},{...copy,players:copy.players.toReversed()},{...copy,players:[{name:'A',coords:{x:.11,y:.2}},{name:'B'}]},{players:copy.players}])assert.equal(sameDisplayValue(a,changed),false);
  assert.equal(sameDisplayValue({value:undefined},{}),false);assert.equal(sameDisplayValue([1],{0:1}),false);
  const deep=(n:number):unknown=>n?{child:deep(n-1)}:0;assert.equal(sameDisplayValue(deep(20),deep(20)),false);
});
test('Stejná hra všech čtyř režimů ignoruje pouze metadata vyřizovaná mimo Scoreboard',()=>{
  const games=[x01Display(deriveState(createGame({startScore:501,doubleOut:true,legsToWin:1},players)),false),cricketDisplay(deriveCricket(createCricket({legsToWin:1},players))),killerDisplay(deriveKiller(createKiller(DEFAULT_KILLER_SETTINGS,players,42))),running(5000).game];
  for(const game of games){const a=clone({...base,game}),b={...clone(a),venue:'Jiné místo',celebration:5,lastEffect:{id:'radkovina' as const,key:10}};assert.ok(sameTvDisplay(a,b));
    assert.equal(sameTvDisplay(a,{...b,boardVisible:false}),false);assert.equal(sameTvDisplay(a,{...b,autodartsEnabled:false}),false);
    assert.equal(sameTvDisplay(a,{...b,boardStatus:{tone:'yellow',label:'Vyjímání'}}),false);
  }
  assert.ok(sameTvDisplay({...base,autodartsEnabled:false},{...base,autodartsEnabled:false,boardStatus:{tone:'yellow',label:'Skryto'}}));
  assert.equal(sameTvDisplay(undefined,base),false);assert.ok(sameTvDisplay(undefined,undefined));
});
test('X01 nový hod, oprava, vrácení a odlišná data hráče se nikdy nevynechají',()=>{
  const game=createGame({startScore:501,doubleOut:true,legsToWin:1},players);
  const a={...base,game:x01Display(deriveState(game),false)},b={...base,game:x01Display(deriveState({...game,current:[makeDart(20,3)]}),false)},c={...base,game:x01Display(deriveState({...game,current:[makeDart(20,2)]}),false)};
  assert.equal(sameTvDisplay(a,b),false);assert.equal(sameTvDisplay(b,c),false);assert.equal(sameTvDisplay(c,a),false);
  const renamed=clone(a);renamed.game.players[7].player.name='Nové jméno';assert.equal(sameTvDisplay(a,renamed),false);
  assert.ok(sameDisplayValue(a.game.players[7],b.game.players[7]));assert.equal(sameDisplayValue(a.game.players[0],b.game.players[0]),false);
});
test('Shooter odpočet nevrací celou obrazovku po 100 ms, ale sekunda, urgentní čtvrtina i nula se vykreslí',()=>{
  assert.ok(sameTvDisplay(running(5000),running(4100)));assert.equal(sameTvDisplay(running(4100),running(4000)),false);
  assert.equal(sameTvDisplay(running(1300),running(1250)),false);assert.ok(sameTvDisplay(running(1200),running(1100)));
  assert.equal(sameTvDisplay(running(100),running(0)),false);
  const changed=clone(running(4900));if(changed.game?.mode==='shooter')changed.game.score.players[0].name='Přejmenován';assert.equal(sameTvDisplay(running(5000),changed),false);
});
test('Los odhalí výsledek, shot feedback a pauzu bez změny vlastnictví / časování animací',()=>{
  const draw=(remainingMs:number,drawStage:'both'|'reveal'):CastSnapshot=>({...base,game:shooterDisplay(shooter,{phase:'drawing',remainingMs,drawStage})});
  assert.ok(sameTvDisplay(draw(3600,'both'),draw(500,'both')));assert.equal(sameTvDisplay(draw(500,'both'),draw(400,'reveal')),false);
  const a=running(4900),cue=clone(a);if(cue.game?.mode==='shooter')cue.game.clock.shotFeedback={id:1,at:100,hit:true};assert.equal(sameTvDisplay(a,cue),false);
  const paused=clone(a);if(paused.game?.mode==='shooter')paused.game.clock.phase='paused';assert.equal(sameTvDisplay(a,paused),false);
  assert.deepEqual(a,running(4900));
});
test('Cricket a Killer nevynechají zásah, body, život, aktivaci, přejmenování ani výsledek hodu',()=>{
  const c:CastSnapshot=clone({...base,game:cricketDisplay(deriveCricket(createCricket({legsToWin:1},players)))});
  const k:CastSnapshot=clone({...base,game:killerDisplay(deriveKiller(createKiller(DEFAULT_KILLER_SETTINGS,players,42)))});
  for(const field of['marks','points','name']){const changed=clone(c);if(changed.game?.mode==='cricket'){
    const p=changed.game.score.players[0];if(field==='marks')p.marks[0]++;else if(field==='points')p.points++;else p.player.name='Nové jméno';
  }assert.equal(sameTvDisplay(c,changed),false);}
  for(const field of['lives','killer','number','result']){const changed=clone(k);if(changed.game?.mode==='killer'){
    const p=changed.game.score.players[0];if(field==='lives')p.lives--;else if(field==='killer')p.killer=!p.killer;else if(field==='number')p.number=20;else changed.game.result.activated=true;
  }assert.equal(sameTvDisplay(k,changed),false);}
});
