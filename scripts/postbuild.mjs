// GitHub Pages serves static files only. Give every route its own index.html so each URL
// answers 200 (and can be indexed), and give the Persian pages a Persian <html> and <head>.
// 404.html stays as the fallback for anything else.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { content, SITE_URL } from '../src/data/content.js';

const dist = new URL('../dist/', import.meta.url);
const html = await readFile(new URL('index.html', dist), 'utf8');

function persian(page) {
  const fa = content.fa;
  const title = page.title ? fa.pageTitle(page.title(fa)) : fa.siteTitle;
  return html
    .replace('<html lang="en">', '<html lang="fa" dir="rtl">')
    .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${fa.bioHeading}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${title}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${SITE_URL}/fa${page.path}`)
    .replace('<meta property="og:type"', '<meta property="og:locale" content="fa_IR" />\n    <meta property="og:type"');
}

function english(page) {
  const en = content.en;
  if (!page.title) return html;
  const title = en.pageTitle(page.title(en));
  return html
    .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${title}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${SITE_URL}${page.path}`);
}

const pages = [
  { path: '', title: null },
  { path: '/work', title: (c) => c.work.title },
  { path: '/cv', title: (c) => c.cv.title },
];

async function put(path, body) {
  const dir = new URL(`.${path}/`, dist);
  await mkdir(dir, { recursive: true });
  await writeFile(new URL('index.html', dir), body);
}

for (const page of pages) {
  if (page.path) await put(page.path, english(page));
  await put(`/fa${page.path}`, persian(page));
}
await writeFile(new URL('404.html', dist), html);
console.log('postbuild: wrote', pages.length * 2 - 1, 'route pages and 404.html');
