// lang.mjs - LÁNG: stills and the film, drawn in headless Chromium (Playwright) and encoded with ffmpeg. Linux or macOS.
//   node tools/lang.mjs stills --at 1.0,9.6,28 [--out build/lang/stills] [--warm 6]      one PNG per time (+ contact sheet)
//   node tools/lang.mjs film [--out build/lang/lang.mp4] [--from 0] [--to 65] [--audio lang/narration.m4a]
//   node tools/lang.mjs strip --from 1.2 --to 2.4 [--step 2] [--out build/lang/strip.jpg]  frames side by side, to check motion
// Each frame is drawn in order from a few frames before the first one asked for, so boil and caches are as they would be in playback.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), require = createRequire(import.meta.url);
const [mode = 'stills', ...av] = process.argv.slice(2), arg = {}; for (let i = 0; i < av.length; i++) if (av[i].startsWith('--')) { const k = av[i].slice(2); arg[k] = (av[i + 1] && !av[i + 1].startsWith('--')) ? av[++i] : true; }
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }
const exe = fs.existsSync('/opt/pw-browsers/chromium') && arg.pw ? { executablePath: '/opt/pw-browsers/chromium' } : {};
const browser = await chromium.launch({ ...exe, args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=' + (arg.angle || (process.platform === 'darwin' ? 'metal' : 'swiftshader'))] });
const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
page.on('pageerror', e => console.log('page error:', e.message)); page.on('console', m => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 300)); });
await page.goto('file://' + path.join(ROOT, 'lang', 'index.html') + '?capture' + (arg.stub ? '&stub' : ''));
const info = await page.evaluate(() => ({ fps: BIDE.LANG.FPS, end: BIDE.LANG.END, w: BIDE.LANG.W, h: BIDE.LANG.H, gl: !!BIDE.LANG.E.stat }));
const fps = info.fps; let drawn = -1e9;
async function frame(n, fmt = 'png', q = .95) { // draws frame n (walking up to it from a little before if needed) and returns the bytes
  const warm = +(arg.warm ?? 6); const from = n - drawn > 0 && n - drawn <= warm + 1 ? drawn + 1 : Math.max(0, n - warm);
  const b64 = await page.evaluate(([a, b, fmt, q]) => { for (let k = a; k <= b; k++) window.LANG_SEEK(k); BIDE.LANG.E.finish && BIDE.LANG.E.finish(); return document.getElementById('film').toDataURL('image/' + fmt, q).split(',')[1]; }, [from, n, fmt, q]);
  drawn = n; return Buffer.from(b64, 'base64');
}
const t0 = Date.now();
if (mode === 'stills') {
  const out = path.resolve(ROOT, arg.out || 'build/lang/stills'); fs.mkdirSync(out, { recursive: true }); const ts = String(arg.at || '1,9.6,28,40,48.5,64').split(',').map(Number), files = [];
  for (const t of ts) { const n = Math.round(t * fps), f = path.join(out, `lang_${t.toFixed(2).replace('.', '_')}s.png`); fs.writeFileSync(f, await frame(n)); files.push(f); console.log(f, ((Date.now() - t0) / 1000).toFixed(0) + 's'); }
  if (files.length > 1) await new Promise(r => { const cols = Math.min(+arg.cols || 3, files.length); const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap(f => ['-i', f]), '-filter_complex', files.map((_, i) => `[${i}:v]scale=360:640[v${i}]`).join(';') + ';' + files.map((_, i) => `[v${i}]`).join('') + `xstack=inputs=${files.length}:layout=` + files.map((_, i) => `${(i % cols) * 360}_${Math.floor(i / cols) * 640}`).join('|') + `:fill=0x1d1a16`, path.join(out, 'contact.jpg')], { stdio: 'inherit' }); ff.on('close', r); });
} else if (mode === 'strip') {
  const a = Math.round(+(arg.from ?? 0) * fps), b = Math.round(+(arg.to ?? 1) * fps), st = +(arg.step || 1), dir = path.resolve(ROOT, 'build/lang/strip'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); const files = [];
  for (let n = a; n <= b; n += st) { const f = path.join(dir, `f${String(n).padStart(5, '0')}.jpg`); fs.writeFileSync(f, await frame(n, 'jpeg', .9)); files.push(f); }
  const out = path.resolve(ROOT, arg.out || 'build/lang/strip.jpg'), cols = Math.min(+arg.cols || 6, files.length), cw = +arg.w || 270, chh = Math.round(cw * 16 / 9);
  await new Promise(r => { const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap(f => ['-i', f]), '-filter_complex', files.map((_, i) => `[${i}:v]scale=${cw}:${chh},drawtext=text='${(a / fps + i * st / fps).toFixed(2)}':x=6:y=6:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.5[v${i}]`).join(';') + ';' + files.map((_, i) => `[v${i}]`).join('') + `xstack=inputs=${files.length}:layout=` + files.map((_, i) => `${(i % cols) * cw}_${Math.floor(i / cols) * chh}`).join('|') + ':fill=0x1d1a16', out], { stdio: 'inherit' }); ff.on('close', r); });
  console.log(out);
} else if (mode === 'film') {
  const a = Math.round(+(arg.from ?? 0) * fps), b = Math.round(+(arg.to ?? info.end) * fps), out = path.resolve(ROOT, arg.out || 'build/lang/lang.mp4'); fs.mkdirSync(path.dirname(out), { recursive: true });
  const audio = arg.audio ? path.resolve(ROOT, arg.audio) : null;
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-', ...(audio ? ['-ss', String(a / fps), '-i', audio, '-c:a', 'aac', '-b:a', '192k', '-shortest'] : []), '-c:v', 'libx264', '-preset', 'slow', '-crf', String(arg.crf || 16), '-tune', 'grain', '-pix_fmt', 'yuv420p', '-r', String(fps), '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let n = a; n < b; n++) { const buf = await frame(n, 'png'); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); if ((n - a) % 48 === 0) console.log(`frame ${n}/${b}  ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(out);
}
await browser.close();
