import { defineConfig } from 'vite';
import { castAudioRecordings } from './scripts/cast-audio-assets.mjs';

export default defineConfig({
  base: './',
  publicDir: 'public/fonts',
  plugins: [{
    name: 'cast-font-paths',
    enforce: 'pre',
    transform(css, id) {
      // Písma zůstávají vedle receiver.html; zvuky se přidávají výslovně níže.
      if (id.endsWith('/src/styles.css')) return css.replaceAll("url('/fonts/", "url('/");
    },
  }, castAudioRecordings()],
  build: {
    target: 'chrome87',
    cssTarget: 'chrome87',
    outDir: 'dist-cast',
    rolldownOptions: { input: 'receiver.html' },
  },
});
