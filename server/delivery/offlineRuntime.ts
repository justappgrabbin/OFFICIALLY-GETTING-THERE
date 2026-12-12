// Lets assembled / delivered apps run without internet. The ported Autoassembler pages load React 18
// and Tailwind from public CDNs; here the same runtimes are served locally from /vendor and the links
// are swapped when a page is served (stored versions are left exactly as the assembler produced them).
// Note: the cdn.tailwindcss.com "play" build has no npm package; the local stand-in is Tailwind's
// official in-browser build (@tailwindcss/browser, v4), which supports the same utility classes.
import path from 'node:path';
import type express from 'express';

const ROOT = process.cwd();
const VENDOR: Record<string, string> = {
  'react.production.min.js': path.join(ROOT, 'node_modules/react18-umd/umd/react.production.min.js'),
  'react-dom.production.min.js': path.join(ROOT, 'node_modules/react-dom18-umd/umd/react-dom.production.min.js'),
  'tailwind-browser.js': path.join(ROOT, 'node_modules/@tailwindcss/browser/dist/index.global.js'),
};

export function registerOfflineRuntime(app: express.Express): void {
  app.get('/vendor/:file', (req, res) => {
    const target = VENDOR[req.params.file];
    if (!target) {
      res.status(404).end();
      return;
    }
    // Delivered apps run in an opaque-origin sandbox and use crossorigin script tags.
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.type('application/javascript').sendFile(target);
  });
}

export function localizeRuntime(html: string, origin: string): string {
  return html
    .replace(/https:\/\/unpkg\.com\/react@18\/umd\/react\.production\.min\.js/g, `${origin}/vendor/react.production.min.js`)
    .replace(/https:\/\/unpkg\.com\/react-dom@18\/umd\/react-dom\.production\.min\.js/g, `${origin}/vendor/react-dom.production.min.js`)
    .replace(/https:\/\/cdn\.tailwindcss\.com/g, `${origin}/vendor/tailwind-browser.js`);
}
