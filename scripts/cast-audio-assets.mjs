import { readFileSync } from 'node:fs';

export function castAudioRecordings() {
  return {
    name: 'cast-audio-recordings',
    generateBundle() {
      const files = ['game/bust.wav', 'game/miss.wav', 'game/applause.wav', 'game/shooter-hit.wav'];
      for (const voice of ['eliska', 'martin']) {
        for (let n = 0; n <= 180; n++) files.push(`cs/${voice}/score/${n}.wav`);
        files.push(`cs/${voice}/fun/gameon.wav`, `cs/${voice}/fun/ambrozovina.wav`, `cs/${voice}/target/bull.wav`);
      }
      files.push('SUPERTONIC-MODEL-LICENSE.txt');
      for (const file of files) this.emitFile({ type: 'asset', fileName: `sounds/${file}`, source: readFileSync(new URL(`../public/sounds/${file}`, import.meta.url)) });
    },
  };
}
