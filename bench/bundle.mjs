// Анализ production-бандла: размеры чанков (raw / gzip), какой чанк грузится на старте.
// Запуск: node bench/bundle.mjs <dist dir> <out.json>
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const [dist, out] = process.argv.slice(2);
const assets = path.join(dist, 'assets');
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const entry = [...html.matchAll(/(?:src|href)="\/assets\/([^"]+\.js)"/g)].map((m) => m[1]);
const files = fs.readdirSync(assets).filter((f) => /\.(js|css)$/.test(f));
const info = files.map((f) => {
  const buf = fs.readFileSync(path.join(assets, f));
  return { file: f, kind: f.endsWith('.css') ? 'css' : 'js', rawKB: +(buf.length / 1024).toFixed(1), gzipKB: +(zlib.gzipSync(buf, { level: 9 }).length / 1024).toFixed(1), initial: entry.includes(f) };
});
// modulepreload тоже считается начальной загрузкой
const preload = [...html.matchAll(/rel="modulepreload"[^>]*href="\/assets\/([^"]+)"/g)].map((m) => m[1]);
info.forEach((i) => { if (preload.includes(i.file)) i.initial = true; });
const js = info.filter((i) => i.kind === 'js');
const sum = (arr, k) => +arr.reduce((s, i) => s + i[k], 0).toFixed(1);
const result = {
  chunks: info.sort((a, b) => b.rawKB - a.rawKB),
  totalJsRawKB: sum(js, 'rawKB'), totalJsGzipKB: sum(js, 'gzipKB'),
  initialJsRawKB: sum(js.filter((i) => i.initial), 'rawKB'), initialJsGzipKB: sum(js.filter((i) => i.initial), 'gzipKB'),
  jsChunks: js.length,
};
fs.writeFileSync(out, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ ...result, chunks: undefined }), '\n', result.chunks.map((c) => `${c.initial ? '*' : ' '} ${c.file} ${c.rawKB}KB / ${c.gzipKB}KB gz`).join('\n'));
