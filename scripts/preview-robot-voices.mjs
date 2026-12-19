// Poslechové návrhy, bez změny hlasatele nebo původních nahrávek.
// Spuštění: node scripts/preview-robot-voices.mjs (vyžaduje ffmpeg v PATH).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'outputs', 'robot-hlas-ukazky');
const rate = 16000;
fs.mkdirSync(out, { recursive: true });

function read(relative) {
  const result = spawnSync('ffmpeg', ['-v', 'error', '-i', path.join(root, relative),
    '-f', 'f32le', '-ar', String(rate), '-ac', '1', 'pipe:1'], { maxBuffer: 8e6, windowsHide: true });
  if (result.error || result.status !== 0) throw result.error ?? new Error(String(result.stderr));
  return Float64Array.from(new Float32Array(Uint8Array.from(result.stdout).buffer));
}

function fft(re, im, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let length = 2; length <= n; length *= 2) {
    const theta = (inverse ? 2 : -2) * Math.PI / length;
    for (let start = 0; start < n; start += length) {
      for (let j = 0; j < length / 2; j++) {
        const c = Math.cos(theta * j), s = Math.sin(theta * j);
        const a = start + j, b = a + length / 2;
        const tr = re[b] * c - im[b] * s, ti = re[b] * s + im[b] * c;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

function robot(input, pitch, dry) {
  const size = 1024, hop = 128, half = size / 2;
  const source = new Float64Array(input.length + size * 2);
  source.set(input, size);
  const result = new Float64Array(source.length), weight = new Float64Array(source.length);
  const window = Float64Array.from({ length: size }, (_, i) => Math.sin(Math.PI * (i + .5) / size));
  // Pevný harmonický nosič: výška hlasu už nekopíruje původní intonaci.
  const carrier = new Float64Array(source.length);
  let seed = 501;
  for (let i = 0; i < carrier.length; i++) {
    let value = 0;
    for (let h = 1; h * pitch < rate / 2; h++) {
      value += Math.sin(2 * Math.PI * h * pitch * i / rate) / Math.sqrt(h);
    }
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    carrier[i] = value + .18 * (seed / 2147483648 - 1);
  }
  // Překrývající se pásma přenášejí artikulaci řeči na bzučivý nosič.
  const mel = hz => 2595 * Math.log10(1 + hz / 700);
  const inverseMel = m => 700 * (10 ** (m / 2595) - 1);
  const centers = Array.from({ length: 42 }, (_, i) => inverseMel(mel(rate / 2) * i / 41));
  const bandWeights = Array.from({ length: half + 1 }, (_, bin) => {
    const hz = bin * rate / size;
    let b = 0;
    while (b < centers.length - 2 && hz > centers[b + 1]) b++;
    const t = (hz - centers[b]) / (centers[b + 1] - centers[b]);
    return [b, 1 - t, b + 1, t];
  });
  for (let start = 0; start + size <= source.length; start += hop) {
    const re = new Float64Array(size), im = new Float64Array(size);
    const cr = new Float64Array(size), ci = new Float64Array(size);
    for (let i = 0; i < size; i++) {
      re[i] = source[start + i] * window[i];
      cr[i] = carrier[start + i] * window[i];
    }
    fft(re, im); fft(cr, ci);
    const energy = new Float64Array(42), carrierEnergy = new Float64Array(42);
    for (let bin = 1; bin <= half; bin++) {
      const [a, wa, b, wb] = bandWeights[bin];
      const e = re[bin] ** 2 + im[bin] ** 2, ce = cr[bin] ** 2 + ci[bin] ** 2;
      energy[a] += wa * e; energy[b] += wb * e;
      carrierEnergy[a] += wa * ce; carrierEnergy[b] += wb * ce;
    }
    const gain = energy.map((e, b) => Math.sqrt(e / (carrierEnergy[b] + 1e-10)));
    for (let bin = 0; bin <= half; bin++) {
      const [a, wa, b, wb] = bandWeights[bin];
      const g = gain[a] * wa + gain[b] * wb;
      // Sykavky zůstávají čitelné; hlubší část řeči je monotónní.
      const original = Math.max(dry, .75 * Math.min(1, Math.max(0, (bin * rate / size - 3200) / 1800)));
      cr[bin] = (1 - original) * cr[bin] * g + original * re[bin];
      ci[bin] = (1 - original) * ci[bin] * g + original * im[bin];
      if (bin > 0 && bin < half) { cr[size - bin] = cr[bin]; ci[size - bin] = -ci[bin]; }
    }
    fft(cr, ci, true);
    for (let i = 0; i < size; i++) {
      result[start + i] += cr[i] * window[i];
      weight[start + i] += window[i] ** 2;
    }
  }
  return input.map((_, i) => result[i + size] / Math.max(weight[i + size], 1e-9));
}

function write(filename, samples) {
  let sum = 0, active = 0, peak = 0;
  for (const x of samples) {
    if (!Number.isFinite(x)) throw new Error('Neplatný vzorek');
    peak = Math.max(peak, Math.abs(x));
    if (Math.abs(x) > .008) { sum += x * x; active++; }
  }
  const gain = Math.min(.13 / Math.sqrt(sum / Math.max(active, 1)), .88 / Math.max(peak, 1e-9));
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write('RIFF', 0); buffer.writeUInt32LE(buffer.length - 8, 4); buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24); buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34); buffer.write('data', 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i] * gain)) * 32767), 44 + i * 2);
  fs.writeFileSync(path.join(out, filename), buffer);
  return { filename, seconds: +(samples.length / rate).toFixed(2), peak: +(peak * gain).toFixed(4) };
}

const clips = ['fun/gameon.wav', 'score/60.wav', 'score/100.wav', 'score/180.wav']
  .map(name => read(`public/sounds/cs/martin/${name}`));
const silence = new Float64Array(Math.round(rate * .55));
function sequence(parts) {
  const result = new Float64Array(parts.reduce((n, p) => n + p.length + silence.length, silence.length));
  let offset = silence.length;
  for (const part of parts) { result.set(part, offset); offset += part.length + silence.length; }
  return result;
}
const variants = [
  ['00-puvodni-martin.wav', null, 1, 'Původní Martin'],
  ['01-jemny-robot.wav', 145, .38, 'Jemně elektronický'],
  ['02-bzucivy-robot.wav', 125, .04, 'Bzučivý, podobný elektrolarynxu'],
  ['03-hluboky-robot.wav', 85, .08, 'Hlubší robot'],
];
const reports = [];
for (const [filename, pitch, dry] of variants) {
  reports.push(write(filename, sequence(pitch ? clips.map(clip => robot(clip, pitch, dry)) : clips)));
}
const description = 'V každé ukázce: „Hra začíná!“ → 60 → 100 → 180. Zvukové návrhy vycházejí z Martina, nejde o věrnou simulaci zdravotnického přístroje.';
fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Ukázky elektronického hlasu</title><style>body{background:#15171c;color:#eee;font:18px system-ui;max-width:740px;margin:40px auto;padding:0 20px}p{line-height:1.6;color:#c8cbd2}article{padding:18px 22px;margin:16px 0;background:#232730;border-radius:14px}h2{font-size:20px;margin:0 0 14px}audio{width:100%}</style><h1>Elektronický hlas pro Šipky</h1><p>${description}</p>${variants.map(([filename,,, title], i) => `<article><h2>${i}. ${title}</h2><audio controls preload="metadata" src="${filename}"></audio></article>`).join('')}</html>`, 'utf8');
fs.writeFileSync(path.join(out, 'README.md'), `# Poslechové návrhy elektronického hlasu\n\n${description}\n\n${variants.map(([filename,,, title]) => `- ${filename}: ${title}`).join('\n')}\n\nObnova: node scripts/preview-robot-voices.mjs. Potřebuje ffmpeg. Nezasahuje do aplikace ani původních WAV.\n`, 'utf8');
fs.writeFileSync(path.join(out, 'verification.json'), JSON.stringify(reports, null, 2));
console.log(JSON.stringify({ out, reports }, null, 2));
