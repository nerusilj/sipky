import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';

const output = new URL('../../outputs/qa/design-check/', import.meta.url);
mkdirSync(output, { recursive: true });
const reportPlugin = { name: 'design-check', configureServer(server) {
  for (const [endpoint, filename] of [['/__design_report', 'measurements.json'], ['/__design_case', 'case-report.json']]) {
    server.middlewares.use(endpoint, (req, res) => {
      if (req.method !== 'POST') { res.statusCode = 405; res.end(); return; }
      let body = '';
      req.on('data', chunk => { body += chunk; if (body.length > 8000000) req.destroy(); });
      req.on('end', () => {
        try { writeFileSync(new URL(filename, output), JSON.stringify(JSON.parse(body), null, 2)); res.end('saved'); }
        catch { res.statusCode = 400; res.end('invalid'); }
      });
    });
  }
} };
const server = await createServer({ plugins: [reportPlugin], server: { host: '127.0.0.1', port: 1460, strictPort: true } });
await server.listen();
console.log('Izolovaná vizuální kontrola: http://127.0.0.1:1460/tests/visual/index.html');
