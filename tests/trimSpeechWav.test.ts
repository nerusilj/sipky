import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { trimSpeechWav } from '../src/caller/trimSpeechWav.mjs';
import { castAudioRecordings } from '../scripts/cast-audio-assets.mjs';

function wav(samples: number[], extra?: { id: string; bytes: Buffer }) {
  const tail = extra ? Buffer.alloc(8 + extra.bytes.length + extra.bytes.length % 2) : Buffer.alloc(0);
  if (extra) { tail.write(extra.id, 0); tail.writeUInt32LE(extra.bytes.length, 4); extra.bytes.copy(tail, 8); }
  const bytes = Buffer.alloc(44 + samples.length * 2 + tail.length);
  bytes.write('RIFF', 0); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(1000, 24); bytes.writeUInt32LE(2000, 28); bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36); bytes.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((value, i) => bytes.writeInt16LE(value, 44 + i * 2)); tail.copy(bytes, 44 + samples.length * 2);
  return bytes;
}
const padded = () => [...Array(250).fill(0), 1, -1, 1000, 0, 0, -1000, ...Array(350).fill(0)];

test('TV řeč: zkrácení přesných nul zachová 80ms okraje i každý vzorek včetně nejtiššího a vnitřních pauz', () => {
  const input = wav(padded()), original = Buffer.from(input), output = Buffer.from(trimSpeechWav(input));
  assert.deepEqual(input, original, 'master se nepřepisuje');
  assert.equal(output.length, 44 + (80 + 6 + 80) * 2);
  assert.deepEqual(output.subarray(44), original.subarray(44 + 170 * 2, 44 + (250 + 6 + 80) * 2));
  assert.deepEqual(output.subarray(8, 40), original.subarray(8, 40), 'frekvence / kanály / bity zůstávají');
  assert.equal(output.readUInt32LE(4), output.length - 8); assert.equal(output.readUInt32LE(40), output.length - 44);
  assert.equal(trimSpeechWav(output), output, 'opakovaná úprava nic dalšího neodstraní');
});

test('TV řeč: krátké okraje, prázdný a úplně tichý WAV zůstávají beze změny', () => {
  for (const samples of [[], Array(500).fill(0), [0, 1, -1, 0], Array(50).fill(0).concat([1000], Array(50).fill(0))]) {
    const input = wav(samples); assert.equal(trimSpeechWav(input), input);
  }
});

test('TV řeč: zachová nečasovaná metadata za daty i správné zarovnání chunků', () => {
  const input = wav(padded(), { id: 'LIST', bytes: Buffer.from('INFOx') });
  const output = Buffer.from(trimSpeechWav(input));
  assert.deepEqual(output.subarray(-14), input.subarray(-14));
  assert.equal(output.readUInt32LE(4), output.length - 8); assert.equal(output.readUInt32LE(40), 166 * 2);
});

test('TV řeč: cizí formát, stereo, časovaná metadata a poškozené WAV nemění ani nevyhazují výjimku', () => {
  const inputs = [Buffer.alloc(10), wav(padded(), { id: 'cue ', bytes: Buffer.alloc(4) }), wav(padded(), { id: 'fact', bytes: Buffer.alloc(4) })];
  for (const [offset, value, size] of [[0, 0, 4], [4, 1, 4], [20, 3, 2], [22, 2, 2], [28, 1, 4], [32, 4, 2], [34, 8, 2], [40, 999999, 4], [40, 1, 4]]) {
    const bytes = wav(padded()); if (size === 2) bytes.writeUInt16LE(value, offset); else bytes.writeUInt32LE(value, offset); inputs.push(bytes);
  }
  for (const input of inputs) assert.equal(trimSpeechWav(input), input);
});

test('TV řeč: funguje také nad pohledem s nenulovým byteOffset', () => {
  const input = wav(padded()), allocation = Buffer.concat([Buffer.alloc(13, 255), input, Buffer.alloc(9, 255)]);
  assert.deepEqual(trimSpeechWav(allocation.subarray(13, 13 + input.length)), trimSpeechWav(input));
});

test('TV export zkracuje pouze kopie hlasů; zachová všechny mastery, herní efekty a licenci', () => {
  const emitted: Array<{ fileName: string; source: Uint8Array }> = [];
  const plugin = castAudioRecordings();
  const hook = plugin.generateBundle as Function;
  hook.call({ emitFile: (value: { fileName: string; source: Uint8Array }) => emitted.push(value) });
  let originalSize = 0, exportedSize = 0, changed = 0;
  for (const asset of emitted) {
    const path = new URL(`../public/${asset.fileName}`, import.meta.url), before = readFileSync(path);
    if (asset.fileName.startsWith('sounds/cs/')) {
      assert.deepEqual(Buffer.from(asset.source), Buffer.from(trimSpeechWav(before)));
      originalSize += before.length; exportedSize += asset.source.length; if (asset.source.length < before.length) changed++;
    } else assert.deepEqual(Buffer.from(asset.source), before, 'časované efekty / licence zůstávají přesné');
    assert.deepEqual(readFileSync(path), before, 'export neupravuje mastery');
  }
  assert.equal(emitted.length, 373); assert.ok(changed > 0 && exportedSize < originalSize);
});
