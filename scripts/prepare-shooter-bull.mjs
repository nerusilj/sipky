// node scripts/prepare-shooter-bull.mjs [--python <python.exe>] [--assets <supertonic-3/assets>]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  if (!['--python', '--assets'].includes(process.argv[i]) || !process.argv[i + 1]) throw Error('Použijte --python nebo --assets.');
  args[process.argv[i].slice(2)] = process.argv[++i];
}
let workspace = root;
while (!existsSync(join(workspace, '.tools', 'supertonic-3', 'assets')) && dirname(workspace) !== workspace) workspace = dirname(workspace);
const python = args.python || join(workspace, '.tools', 'supertonic-runtime', 'Scripts', 'python.exe');
const assets = args.assets || join(workspace, '.tools', 'supertonic-3', 'assets');
if (!existsSync(python) || !existsSync(assets)) throw Error('Chybí místní Supertonic; viz docs/hlasatel.md.');
const voices = ['eliska', 'martin'];
const items = voices.map(voice => ({ text: 'Bul.', voice, seed: 525, output: `public/sounds/cs/${voice}/target/bull.wav` }));
mkdirSync(join(root, '.test-tmp'), { recursive: true });
const manifest = join(root, '.test-tmp', 'shooter-bull-generation.json');
writeFileSync(manifest, JSON.stringify(items, null, 2));
const child = spawn(python, [join(root, 'scripts', 'generate-voice.py'), '--assets', assets, '--manifest', manifest], { stdio: 'inherit', windowsHide: true });
child.on('error', error => { console.error(error.message); process.exitCode = 1; });
child.on('exit', code => {
  if (code !== 0) { process.exitCode = code ?? 1; return; }
  const entries = items.map(item => {
    const bytes = readFileSync(join(root, item.output));
    if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE') throw Error('Neplatný BULL WAV.');
    return `  ${item.voice}: '${bytes.toString('base64')}',`;
  });
  writeFileSync(join(root, 'src', 'caller', 'shooterBullClips.ts'), `// Vygenerováno scripts/prepare-shooter-bull.mjs; stejné WAV jsou v public/sounds/cs/<hlas>/target/bull.wav.\nexport const SHOOTER_BULL_WAV_BASE64 = {\n${entries.join('\n')}\n} as const;\n`);
  console.log('BULL: oba hlasy i vložené WAV připravené.');
});
