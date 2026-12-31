import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { LegCalibration, LEG_CALIBRATION_TIMEOUT_MS } from '../src/game/legCalibration.ts';

const frame = (status = 'Throw', throws: unknown[] = []) => ({ type: 'state', data: { status, connected: true, running: true, throws } });
const dart = { segmentNumber: 20, multiplier: 1, segmentName: 'S20' };

function setup() {
  let enabled = true, calls = 0, resumes = 0;
  let finish!: () => void, reject!: (error: string) => void;
  const gate = new LegCalibration(() => enabled);
  gate.configure(true, action => {
    if(action==='reset')return Promise.resolve().then(()=>{gate.observe(frame());});
    calls++; return new Promise<void>((yes, no) => { finish = yes; reject = no; });
  });
  gate.syncConnection(true, false); gate.observe(frame());
  return { gate, calls: () => calls, resumes: () => resumes, start: () => gate.prepare('x01', 1, () => { resumes++; }),
    finish: () => finish(), currentFinish: () => finish, reject: () => reject('HTTP 409'), disable: () => { enabled = false; gate.syncConnection(true, false); } };
}

test('automatická kalibrace je volitelná a mimo nativní aplikaci se nevynucuje', async () => {
  const s = setup(); s.disable(); s.start(); await turn();
  assert.equal(s.gate.get(), undefined); assert.equal(s.calls(), 0);
  const web = new LegCalibration(() => true); web.prepare('cricket', 1, () => assert.fail());
  assert.equal(web.get(), undefined);
});

test('počká na prázdný terč, nebere HTTP přijetí za dokončení a obnoví hru právě jednou', async () => {
  const s = setup(); s.gate.observe(frame('Takeout', [dart])); s.start(); await turn();
  assert.equal(s.calls(), 0); assert.equal(s.gate.get()?.phase, 'waiting-empty');
  s.gate.observe(frame('Takeout in progress')); assert.equal(s.calls(), 0);
  s.gate.observe(frame()); await turn(); assert.equal(s.calls(), 1);
  s.gate.observe(frame()); s.finish(); await turn();
  assert.equal(s.gate.get()?.phase, 'calibrating'); assert.equal(s.resumes(), 0);
  s.gate.observe(frame('Calibrating')); s.gate.observe(frame('Throw', [dart]));
  assert.equal(s.resumes(), 0);
  s.gate.observe(frame()); s.gate.observe(frame());
  assert.equal(s.resumes(), 1); assert.equal(s.gate.get(), undefined); assert.equal(s.calls(), 1);
});

test('kalibrace i její dokončení mohou přijít ještě před HTTP odpovědí', async () => {
  const s = setup(); s.start(); await turn();
  s.gate.observe(frame('calibrating')); s.gate.observe(frame()); assert.equal(s.resumes(), 0);
  s.finish(); await turn(); assert.equal(s.resumes(), 1);
});

test('neúplná zpráva, zastavená detekce ani neplatné šipky nejsou důkazem připraveného terče', async () => {
  const s = setup(); s.gate.syncConnection(true, true); s.start(); await turn();
  for (const data of [{ throws: [] }, { status: 'Throw' }, { status: 'Throw', throws: [{}] },
    { status: 'Throw', throws: [], running: false }, { status: 'Throw', throws: [], connected: false }]) {
    s.gate.observe({ type: 'state', data }); s.gate.syncConnection(true, false); await turn();
    assert.equal(s.calls(), 0);
  }
  s.gate.observe(frame()); await turn(); assert.equal(s.calls(), 1); s.gate.cancel('x01'); s.finish(); await turn();
});

test('již běžící kalibraci vyčká a poté provede vlastní přípravu s resetem', async () => {
  for (const before of [true, false]) {
    const s = setup();
    s.gate.observe(frame(before ? 'Calibrating' : 'Takeout', [dart])); s.start(); await turn();
    if (!before) s.gate.observe(frame('Calibrating'));
    s.gate.observe(frame()); await turn();
    assert.equal(s.calls(), 1); assert.equal(s.resumes(), 0);
    s.gate.observe(frame('Calibrating')); s.finish(); await turn(); s.gate.observe(frame());
    assert.equal(s.resumes(), 1);
  }
});

test('čeká na dokončení jiného příkazu a čerstvá ne-prázdná zpráva má přednost', async () => {
  const s = setup(); s.gate.syncConnection(true, true); s.start(); await turn();
  assert.equal(s.calls(), 0);
  s.gate.syncConnection(true, false); s.gate.observe(frame('Throw', [dart])); await turn();
  assert.equal(s.calls(), 0);
  s.gate.observe(frame()); await turn(); assert.equal(s.calls(), 1); s.gate.cancel('x01'); s.finish(); await turn();
});

test('timeout, odpojení i HTTP chyba nechají volbu opakovat nebo pokračovat; nevzniká automatická smyčka', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const s = setup(); s.start(); await turn(); s.reject(); await turn();
  assert.match(s.gate.get()?.error??'', /Kalibrace terče: HTTP 409/); assert.equal(s.resumes(), 0);
  s.gate.observe(frame()); assert.equal(s.calls(), 1);
  s.gate.retry(); await turn(); assert.equal(s.calls(), 2); s.finish(); await turn();
  t.mock.timers.tick(LEG_CALIBRATION_TIMEOUT_MS);
  assert.equal(s.gate.get()?.phase, 'error'); assert.equal(s.resumes(), 0);
  s.gate.retry(); s.gate.observe(frame()); await turn(); s.gate.syncConnection(false, false);
  assert.match(s.gate.get()?.error ?? '', /připojený/);
  s.finish(); await turn(); assert.equal(s.resumes(), 0);
  s.gate.syncConnection(true, false); s.gate.observe(frame()); await turn(); assert.equal(s.calls(), 3);
  s.gate.skip(); assert.equal(s.resumes(), 1); assert.equal(s.gate.get(), undefined);
});

test('přeskočení, zrušení a nový zápas ignorují opožděné odpovědi původního příkazu', async () => {
  const s = setup(); s.start(); await turn(); const finishOld = s.currentFinish();
  s.gate.skip(); assert.equal(s.resumes(), 1);
  s.start(); s.gate.observe(frame()); await turn(); finishOld(); await turn(); assert.equal(s.gate.get()?.phase, 'sending');
  s.gate.cancel('x01'); s.finish(); await turn();
  assert.equal(s.resumes(), 1); assert.equal(s.gate.get(), undefined);
  s.start(); s.gate.observe(frame()); await turn(); s.disable(); s.finish(); await turn(); assert.equal(s.resumes(), 2);
});
