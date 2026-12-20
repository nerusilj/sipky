import test from 'node:test';
import assert from 'node:assert/strict';
import { ShooterReceiverPresentation } from '../src/cast/shooterReceiverPresentation.ts';
import { createShooter, deriveShooter, DEFAULT_SHOOTER_SETTINGS, addShooterDart } from '../src/game/shooter.ts';
import { makeDart } from '../src/game/x01.ts';
import { shooterDisplay, readCastMessage } from '../src/cast/protocol.ts';

const game = createShooter(DEFAULT_SHOOTER_SETTINGS, [{id:'test',name:'Test',color:'#fff'}], 765);
const display = shooterDisplay(deriveShooter(game), {phase:'off',remainingMs:0});
const frame = (cue?: {id:number;hit:boolean;at:number}, remainingMs=0) => JSON.parse(JSON.stringify({...display,clock:{phase:'off',remainingMs,shotFeedback:cue}}));

test('TV odezva: rozdíl hodin zařízení o den nebo rok čerstvý zásah nepřeskočí', () => {
  for (const offset of [-365*86400000,-86400000,-3000,3000,86400000,365*86400000]) {
    const view=new ShooterReceiverPresentation(),now=1800000000000;
    for (const hit of [true,false]) {
      view.reset(); const result=view.receive(frame({id:1,hit,at:now+offset}),now);
      assert.deepEqual(result.clock.shotFeedback,{id:1,hit,at:now});
      assert.ok(readCastMessage({v:1,type:'state',seq:1,snapshot:{venue:'Test',autodartsEnabled:false,boardVisible:false,game:result}}));
    }
  }
});

test('TV odezva: kopie snímku neobnovují 650 ms, vypršení u odesílače ji nezkrátí', () => {
  const view=new ShooterReceiverPresentation(),cue={id:1,hit:true,at:123},now=10000;
  assert.equal(view.receive(frame(cue),now).clock.shotFeedback?.at,now);
  for (const elapsed of [100,300,649]) {
    assert.equal(view.receive(frame(cue),now+elapsed).clock.shotFeedback?.at,now);
    assert.equal(view.receive(frame(),now+elapsed).clock.shotFeedback?.at,now);
  }
  assert.equal(view.receive(frame(),now+650).clock.shotFeedback,undefined);
  assert.equal(view.receive(frame(cue),now+800).clock.shotFeedback,undefined);
  assert.equal(view.receive(frame({...cue,id:2,hit:false}),now+900).clock.shotFeedback?.hit,false);
});

test('TV odezva: pauza ruší efekt a starý snímek po obnovení ho neopakuje', () => {
  const view=new ShooterReceiverPresentation(),cue={id:1,hit:true,at:1};
  view.receive(frame(cue),1000);
  for (const phase of ['paused','manual','offline','blocked']) {
    assert.equal(view.receive({...frame(cue),clock:{phase,remainingMs:0}},1100).clock.shotFeedback,undefined);
  }
  assert.equal(view.receive(frame(cue),1200).clock.shotFeedback,undefined);
  view.reset(); assert.equal(view.receive(frame(cue),2000).clock.shotFeedback?.at,2000);
});

test('TV časové snímky znovu nevytvářejí skóre, skutečný hod i oprava ho aktualizují', () => {
  const view=new ShooterReceiverPresentation(),first=view.receive(frame(),1000);
  for(let i=1;i<=35;i++) assert.equal(view.receive(frame(undefined,i),1000+i*100).score,first.score);
  const hit=shooterDisplay(deriveShooter(addShooterDart(game,makeDart(8,1))),{phase:'off',remainingMs:0});
  const next=view.receive(hit,5000);assert.notEqual(next.score,first.score);assert.equal(view.receive(JSON.parse(JSON.stringify(hit)),5100).score,next.score);
  assert.equal(view.receive(frame(),5200).score.points[0],0);
});
