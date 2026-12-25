/**
 * Adds the version number to the address of every file the page loads, such as js/app.js?v=1.1.1.
 *
 * Browsers keep files for a while after a visit. Without this, someone who was here before an update could get the
 * new page with some of the old code, which breaks it. A new version means new addresses, so everything is fetched
 * afresh. The modules import each other by plain name; an import map in index.html turns those names into the
 * stamped addresses, so the code itself never has to mention them.
 *
 * Run "npm run stamp" after changing the version or adding, moving or removing a module. A test checks that it was done.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { VERSION } from '../js/version.js';

const root = new URL('../', import.meta.url);
const page = new URL('index.html', root);

/** The import map for the current version and modules. */
export function importMap() {
  const modules = readdirSync(new URL('js/', root), { recursive: true })
    .filter((file) => file.endsWith('.js'))
    .map((file) => `js/${file.replaceAll('\\', '/')}`)
    .sort();
  return { imports: Object.fromEntries(modules.map((file) => [`./${file}`, `./${file}?v=${VERSION}`])) };
}

/** The page with its stylesheet, entry point and import map stamped with the current version. */
export function stamp(html) {
  return html
    .replace(/href="style\.css[^"]*"/, `href="style.css?v=${VERSION}"`)
    .replace(/src="js\/main\.js[^"]*"/, `src="js/main.js?v=${VERSION}"`)
    .replace(
      /(<script type="importmap">)[\s\S]*?(<\/script>)/,
      (_, open, close) =>
        `${open}\n${JSON.stringify(importMap(), null, 2).replace(/^/gm, '      ')}\n    ${close}`,
    );
}

// Only when run directly; the tests import this file too.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  writeFileSync(page, stamp(readFileSync(page, 'utf8')));
}
