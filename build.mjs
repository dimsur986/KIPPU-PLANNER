import fs from 'fs'; import crypto from 'crypto'; import { execSync } from 'child_process';
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist/fonts', { recursive: true });
for (const f of fs.readdirSync('src')) if (f !== 'input.css') fs.copyFileSync(`src/${f}`, `dist/${f}`);
execSync('npx tailwindcss -c tailwind.config.js -i src/input.css -o dist/app.css --minify', { stdio: 'inherit' });
fs.mkdirSync('dist/vendor');
fs.copyFileSync('node_modules/jsqr/dist/jsQR.js', 'dist/vendor/jsQR.js');
fs.copyFileSync('node_modules/qrcode-generator/qrcode.js', 'dist/vendor/qrcode.js');
let css = '';
for (const [p, ws] of [['inter', [400, 500, 600]], ['plus-jakarta-sans', [600, 700]], ['ibm-plex-mono', [400, 500, 600]]]) {
  const name = p.split('-').map(w => w === 'ibm' ? 'IBM' : w[0].toUpperCase() + w.slice(1)).join(' ');
  for (const w of ws) { const f = `${p}-latin-${w}-normal.woff2`; fs.copyFileSync(`node_modules/@fontsource/${p}/files/${f}`, `dist/fonts/${f}`); css += `@font-face{font-family:"${name}";font-weight:${w};font-display:swap;src:url(fonts/${f})}`; }
}
fs.appendFileSync('dist/app.css', css);
fs.cpSync('licenses', 'dist/licenses', { recursive: true });
const files = fs.readdirSync('dist', { recursive: true }).filter(f => fs.statSync(`dist/${f}`).isFile()).sort();
const v = crypto.createHash('sha1'); files.forEach(f => v.update(fs.readFileSync(`dist/${f}`)));
fs.writeFileSync('dist/sw.js', `const CACHE='kippu-${v.digest('hex').slice(0, 10)}',FILES=${JSON.stringify(['./', ...files])};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('kippu-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true})).then(h=>h||fetch(e.request)))});
`);
