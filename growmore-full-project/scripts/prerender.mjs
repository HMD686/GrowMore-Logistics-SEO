// Pre-renders the homepage into dist/index.html after `vite build`,
// so Google (and every other crawler) receives real HTML text, not an empty <div id="root">.
//
// SAFETY: if anything goes wrong, this script only prints a warning and leaves the normal
// client-rendered build untouched, so a deploy can never be broken by pre-rendering.
import {build} from 'vite';
import {existsSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = process.cwd();
const distDir = resolve(root, 'dist');
const distIndex = join(distDir, 'index.html');
const ssrDir = resolve(root, 'dist-server');
const PLACEHOLDER = '<div id="root"></div>';

try {
  if (!existsSync(distIndex)) throw new Error('dist/index.html not found (run "vite build" first)');

  // 1) Build the server-side entry
  await build({
    logLevel: 'warn',
    build: {ssr: 'src/entry-server.tsx', outDir: 'dist-server', emptyOutDir: true},
  });

  const entryFile = readdirSync(ssrDir).find((f) => /^entry-server\.m?js$/.test(f));
  if (!entryFile) throw new Error('server bundle not found in dist-server/');

  // 2) Render the app to an HTML string
  const {render} = await import(pathToFileURL(join(ssrDir, entryFile)).href);
  const appHtml = render();
  if (typeof appHtml !== 'string' || appHtml.length < 2000 || !appHtml.includes('<h1')) {
    throw new Error('rendered HTML looks incomplete (' + (appHtml?.length ?? 0) + ' chars)');
  }

  // 3) Every image URL in the HTML must exist in the final build, otherwise do not use it
  const urls = [...appHtml.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  const missing = urls.filter((u) => !existsSync(join(distDir, u)));
  if (missing.length) throw new Error('asset files missing from build: ' + missing.join(', '));

  // 4) Inject into the built page
  const template = readFileSync(distIndex, 'utf8');
  if (!template.includes(PLACEHOLDER)) throw new Error('could not find ' + PLACEHOLDER + ' in dist/index.html');
  writeFileSync(distIndex, template.replace(PLACEHOLDER, '<div id="root">' + appHtml + '</div>'));

  console.log('[prerender] OK - homepage pre-rendered (' + Math.round(appHtml.length / 1024) + ' KB of HTML)');
} catch (err) {
  console.warn('[prerender] SKIPPED - site will still work as a normal client-rendered app.');
  console.warn('[prerender] reason:', err && err.message ? err.message : err);
} finally {
  rmSync(ssrDir, {recursive: true, force: true});
}
