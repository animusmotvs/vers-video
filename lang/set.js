// set.js - LÁNG: the place. One palm-sized moss carpet on a forest floor, in millimetres, seen through a camera.
//
// World: X right, Y up, Z away from the first close-up. The burning head of the match rests at (0, 6, 0).
// Everything recognisable is placed once in the world (match, the dry grass blade that bends back, the small tipped flower,
// three trunks) and drawn through the same camera, so the close-up and the wide frame show one place.
// Drawing is done straight in sheet pixels (1080 x 1920): positions come from cam.P(), sizes from its scale (px per mm).
window.BIDE = window.BIDE || {};
(function () {
  const B = window.BIDE, A = B.anim, { clamp, lerp, hash, noise1, mixc, spline } = A;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, PI = Math.PI, hyp = Math.hypot;
  const S = B.LANG = B.LANG || {};

  /* ------------------------------------------------------------- palette */
  const C = S.C = {
    paper: '#efe5cb', paperWarm: '#f3e8cc',
    sage: '#9ea98b', sageLt: '#c3c9a9', olive: '#71774a', oliveDk: '#4d5536', moss: '#5f6b3c', mossDk: '#3b4430', mossLt: '#a4ad6c',
    bark: '#81786b', barkDk: '#5a554d', barkLt: '#a79f90', litter: '#9a8466', litterDk: '#6e5d48', needle: '#8a6f4e',
    straw: '#cdb983', strawDk: '#9b8558', strawLt: '#e6d7a6',
    petal: '#f6f1e6', petalShade: '#d9cfc8', vein: '#b48ba3', leaf: '#8a9a52', leafDk: '#5e6d3a',
    honey: '#f3b437', gold: '#e7961f', goldDeep: '#d17a17', edge: '#e2652a', glow: '#f6cf6a',
    red: '#c0321f', redDeep: '#931c16', ember: '#e2542a',
    head: '#7b3324', headDk: '#4a2219', char: '#2b2422', stick: '#e2cc9a', stickDk: '#b49a68',
    skin: '#e3b897', skinDk: '#bb8466', skinLt: '#f0d1b4', nail: '#efd6c6', graphite: '#6d6a68', ink: '#463d33'
  };

  /* ------------------------------------------------------------- camera */
  // pos [x,y,z] mm, yaw (rad, + turns right), pitch (rad, + looks up), f focal length in px, focus distance mm, aperture
  S.camera = function (o) {
    const [px, py, pz] = o.pos, yaw = o.yaw || 0, th = o.pitch || 0, f = o.f || 1296, cx = o.cx ?? 540, cy = o.cy ?? 960;
    const F = [sin(yaw) * cos(th), sin(th), cos(yaw) * cos(th)], R = [cos(yaw), 0, -sin(yaw)], U = [-sin(yaw) * sin(th), cos(th), -cos(yaw) * sin(th)];
    const cam = {
      o, f, cx, cy, pos: o.pos,
      // P(x,y,z) -> [sx, sy, scale px/mm, depth mm]
      P(x, y, z) { const dx = x - px, dy = y - py, dz = z - pz, zc = dx * F[0] + dy * F[1] + dz * F[2], xr = dx * R[0] + dz * R[2], yu = dx * U[0] + dy * U[1] + dz * U[2], zz = max(zc, .5); return [cx + f * xr / zz, cy - f * yu / zz, f / zz, zc]; },
      // blur radius in px for something at depth zc (thin lens, focus at o.focus)
      blur(zc) { const fo = o.focus || 60; return min(o.maxBlur ?? 46, abs(1 / max(zc, 1) - 1 / fo) * f * (o.ap ?? 1.15)); },
      depth(zc) { return clamp(1 - cam.blur(zc) / 26, 0, 1); }
    };
    return cam;
  };
  // the two places the camera rests, and the move between them
  S.CAMS = {
    close: { pos: [3, 6.2, -52], pitch: .16, yaw: 0, focus: 52, ap: 1.15 },
    wide: { pos: [-22, 152, -232], pitch: -.15, yaw: .03, focus: 330, ap: .45, cy: 960 }
  };
  S.camAt = function (k) { // 0 = close, 1 = wide. Distance is interpolated in log space so the move feels even.
    const a = S.CAMS.close, b = S.CAMS.wide, e = A.ease.io(clamp(k)), le = (x, y) => lerp(x, y, e);
    const tgt = [0, 6, 0], da = a.pos.map((v, i) => v - tgt[i]), db = b.pos.map((v, i) => v - tgt[i]);
    const ra = hyp(...da), rb = hyp(...db), r = Math.exp(lerp(Math.log(ra), Math.log(rb), e)), dir = da.map((v, i) => le(v / ra, db[i] / rb)), dl = hyp(...dir);
    return S.camera({ pos: dir.map((v, i) => tgt[i] + v / dl * r), pitch: le(a.pitch, b.pitch), yaw: le(a.yaw, b.yaw), focus: Math.exp(lerp(Math.log(a.focus), Math.log(b.focus), e)), ap: le(a.ap, b.ap), cy: le(a.cy ?? 960, b.cy ?? 960) });
  };

  /* ------------------------------------------------------------- the world (fixed, seeded) */
  const rng = s => { let i = 0; return () => hash(s, ++i, 7.7); };
  const HEAD = S.HEAD = [0, 6, 0];
  // the match lies slanted: head on a hummock, stick going down-left toward the camera into the moss
  const MDIR = (() => { const d = [-.78, -.115, -.6], l = hyp(...d); return d.map(v => v / l); })();
  S.MATCH = { head: HEAD, dir: MDIR, len: 46, thick: 2.3 };
  // moss hummocks of the carpet: [x, z, radius, height, seed]. Kept clear of the stick's path.
  const HUMPS = S.HUMPS = (() => {
    const R = rng(11), out = [], onStick = (x, z) => { for (let s = 0; s < 46; s += 2) { const q = [HEAD[0] + MDIR[0] * s, HEAD[2] + MDIR[2] * s]; if (hyp(x - q[0], z - q[1]) < 5.5) return true; } return false; };
    out.push([0.4, 1.4, 6.2, 5.2, 1]); // the one the head rests on
    for (const q of [[-29, -22, 11, 5.6, 901], [27, -20, 12, 6, 902], [-44, -6, 10, 5.2, 903], [43, -4, 10, 5.4, 904], [2, -29, 10, 2.6, 905]]) out.push(q); // near cushions
    for (let i = 0; i < 150 && out.length < 74; i++) {
      const a = R() * PI * 2, u = Math.sqrt(R()), x = cos(a) * u * 66 + 4, z = sin(a) * u * 48 + 6, r = 5 + R() * 9 * (1 - .4 * u), h = 3 + R() * 4.2 * (1 - .5 * u);
      if (onStick(x, z) && hyp(x, z) > 7) continue; if (z - r < -40) continue; if (z < 0 && abs(x - 1) < r + 9 && h > 2.8) continue; out.push([x, z, r, h, i + 2]);
    }
    return out;
  })();
  const mossH = (x, z) => { let h = 0; for (const q of HUMPS) { const d = hyp(x - q[0], z - q[1]) / q[2]; if (d < 1) h = max(h, q[3] * Math.sqrt(1 - d * d)); } return h; };
  S.mossH = mossH;
  // a tall haircap sprig right beside the head: the one the flame snaps at
  S.STRAND = { base: [9.6, 3, -1.2], top: [8.3, 13.2, -1.8] };
  // the dry grass blade: rooted behind the match, rises, then bends back away from it
  S.GRASS = { pts: [[15, 0, 17], [16.1, 14, 17.6], [17.1, 28, 18.2], [18.1, 38, 18.6], [19.7, 45.5, 19], [22.9, 49.5, 19.3], [26.5, 49, 19.5], [30, 45.5, 19.6], [32.1, 41.5, 19.6]], w: 2.4 };
  // the small wood-sorrel flower, tipped to one side
  S.FLOWER = { root: [-14, 0, 31], stem: [[-14, 0, 31], [-14.5, 10, 31.5], [-15.6, 22, 32], [-17.2, 31, 32.4], [-19.6, 36.4, 32.6]], head: [-21.4, 38.2, 32.6], tilt: -2.05, r: 7.4,
    leaves: [[-21, 7.5, 27, .2], [-8.8, 6.6, 34.5, -.4], [-15.5, 9.2, 37, .05]] };
  // the other small flowers of the forest floor (all of them smile on line 12). Built like the first one.
  S.FLOWERS = [[-150, 150, 34, -1.15, 8], [175, 205, 30, -2.0, 7.6], [-62, 335, 36, -1.3, 8.4], [205, 95, 28, -1.95, 7.2], [-190, 300, 32, -2.1, 8], [96, 430, 34, -1.2, 8.4], [-120, 70, 26, -1.9, 7]].map(([x, z, h, tilt, r], i) => {
    const lean = tilt < -1.6 ? -1 : 1, hx = x + lean * 5.5, hy = h + 1.5;
    return { stem: [[x, 0, z], [x + lean * .4, h * .3, z], [x + lean * 1.5, h * .62, z], [x + lean * 3.4, h * .88, z], [x + lean * 4.8, h, z]], head: [hx + lean * 1.2, hy, z], tilt, smileTilt: lean < 0 ? -1.7 : -1.44, r,
      leaves: [[x - 6, 6.5, z - 3, .2], [x + 5.5, 5.8, z + 2, -.4], [x - .5, 7.5, z + 5, .05]], delay: .12 + i * .09 };
  });
  // trunks: [x, z, radius]
  S.TRUNKS = [[-250, 560, 150], [270, 800, 185], [-420, 1500, 140], [-60, 2300, 130], [820, 2500, 170]];

  /* ------------------------------------------------------------- drawing helpers */
  const ln = (p, pts, st) => { if (pts.length >= 2) p.line(pts, st); };
  function lump(cx, cy, rx, ryTop, ryBot, seed, rough = .12, n = 14) { const q = []; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, up = sin(a) < 0, rr = 1 + (hash(seed, i, 3) - .5) * rough * 2; q.push([cx + cos(a) * rx * rr, cy + sin(a) * (up ? ryTop : ryBot) * rr]); } return q; }
  S.lump = lump;
  const soft = (cam, zc, extra = 0) => cam.blur(zc) * .8 + extra;
  const haze = (c, cam, zc, k = 1) => mixc(c, C.paper, clamp((Math.log(max(zc, 1)) - Math.log(260)) / 2.6, 0, .8) * k);

  /* ------------------------------------------------------------- far: paper, trunks, forest floor */
  S.drawBack = function (p, cam, o = {}) {
    p.layer('back', { depth: .05, still: o.still, every: 5 });
    // a light warm wash high up, a little cooler sage lower: the forest's air, mostly paper
    p.mass([[-30, -30], [1110, -30], [1110, 1960], [-30, 1960]], { sharp: true, color: { lin: [0, 0, 0, 1920], stops: [[0, '#efe6cd'], [.45, '#e7e2c6'], [1, '#d9dcc0']] }, alpha: .55, dir: 1.5, len: 1.4, size: 1.3, vary: .25 });
    // trunks, far to near
    const tr = S.TRUNKS.map(t => [t, cam.P(t[0], 0, t[1])]).sort((a, b) => b[1][3] - a[1][3]);
    for (const [[x, z, r], q] of tr) {
      if (q[3] < 60) continue; const s = q[2], w = r * s, bx = q[0], by = q[1], bl = soft(cam, q[3]), d = cam.depth(q[3]), wide = cam.o.focus > 300;
      if (bx + w < -60 || bx - w > 1140) continue;
      const top = -80, hz = haze(C.bark, cam, q[3], wide ? .9 : 1.15), dk = haze(C.barkDk, cam, q[3], wide ? .9 : 1.1), lt = haze(C.barkLt, cam, q[3]);
      p.layer('trunk' + Math.round(x), { depth: d * .9, still: o.still, every: 5 });
      const lean = (hash(x, 2, 1) - .5) * .04, xt = bx + lean * (by - top);
      const body = [[bx - w * 1.32, by + w * .06], [bx - w * 1.08, by - w * .3], [bx - w * .98, by - w * 1.1], [xt - w * .92, top], [xt + w * .92, top], [bx + w * .98, by - w * 1.1], [bx + w * 1.1, by - w * .34], [bx + w * 1.38, by + w * .08], [bx, by + w * .12]];
      if (!wide) { p.layer('trunkglaze' + Math.round(x), { depth: 0, still: o.still, every: 5 }); p.shade(body, { color: mixc(hz, C.paper, .35), alpha: .22, soft: bl + 10 }); continue; }
      p.mass(body, { color: { lin: [bx - w, 0, bx + w, 0], stops: [[0, lt], [.45, hz], [1, dk]] }, dir: -PI / 2, len: 1.2, size: .9, vary: .3, soft: bl, alpha: .95 });
      if (d > .35) {
        p.shade([[bx + w * .15, by], [xt + w * .2, top], [xt + w * .92, top], [bx + w * 1.2, by]], { color: C.barkDk, alpha: .35, soft: 20 * s + bl });
        const R = rng(x * 3 + 1); for (let i = 0; i < 16; i++) { const u = R() * 2 - 1, xx = bx + u * w * .85, y0 = by - w * (.4 + R()) - R() * 400, y1 = y0 - 260 - R() * 700; ln(p, [[xx, y0, .5], [xx + (R() - .5) * 8 + lean * 200, (y0 + y1) / 2, 1], [xx + lean * (y0 - y1), y1, .4]], { color: u > .2 ? C.barkDk : C.bark, w: 2.4 + 2 * R(), press: .45 * d, taper: [.3, .3], wobble: 1.4, medium: i % 3 ? 'crayon' : 'graphite' }); }
        ln(p, [[bx - w * 1.3, by + 4], [bx - w * .98, by - w * 1.1], [xt - w * .92, top]], { color: C.ink, w: 2.6, press: .5 * d, taper: [.1, .3], wobble: 1.2 });
        ln(p, [[bx + w * 1.36, by + 4], [bx + w * .98, by - w * 1.1], [xt + w * .92, top]], { color: C.ink, w: 3, press: .6 * d, taper: [.1, .3], wobble: 1.2 });
      }
    }
  };
  // the forest floor around the carpet: litter, needles, a few roots and moss islands. Only matters from above.
  S.drawFloor = function (p, cam, o = {}) {
    p.layer('floor', { depth: .55, still: o.still, every: 5 });
    const g = (x, z) => cam.P(x, 0, z), wide = cam.o.focus > 300;
    // the floor as a big mass from the far edge down to the bottom of the sheet
    const far = [], R = rng(31); for (let i = 0; i <= 10; i++) { const x = lerp(-1900, 1900, i / 10); far.push(g(x, 3400)); }
    const fl = far.map(q => [q[0], q[1]]).concat([[1200, 2000], [-120, 2000]]);
    p.mass(fl, { color: { lin: [0, far[5][1], 0, 1920], stops: [[0, mixc(C.litter, C.paper, .45)], [.5, C.litter], [1, mixc(C.litterDk, C.litter, .4)]] }, dir: 0, len: .8, size: .9, vary: .5, soft: wide ? 0 : 30, alpha: wide ? .9 : .7 });
    if (!wide) return;
    // fallen leaves and needles, scattered on the ground plane (only near enough to read)
    const items = []; for (let i = 0; i < 260; i++) { const x = (R() - .5) * 1500, z = -200 + R() * 1900, q = g(x, z); if (q[1] < -40 || q[1] > 1990 || q[0] < -60 || q[0] > 1140 || hyp(x, z - 5) < 80) continue; items.push([q[3], x, z, q, R(), R(), R()]); }
    items.sort((a, b) => b[0] - a[0]);
    const lv = [[], [], []]; for (const [zc, x, z, q, a, b, c] of items) { const s = q[2], L = (14 + 16 * a) * s, Wd = L * .42, an = b * PI, k = 1 - abs(cam.o.pitch) * 0, sq = .45 + .5 * abs(sin(cam.o.pitch)); const e = []; for (let j = 0; j < 10; j++) { const t = j / 10 * PI * 2; e.push([q[0] + cos(an) * cos(t) * L * .5 - sin(an) * sin(t) * Wd * .5, q[1] + (sin(an) * cos(t) * L * .5 + cos(an) * sin(t) * Wd * .5) * sq]); } lv[c < .4 ? 0 : c < .75 ? 1 : 2].push(e); }
    [mixc(C.litterDk, C.mossDk, .2), C.litter, mixc(C.litter, '#c4a77a', .5)].forEach((col, k) => p.mass(ctx => { ctx.beginPath(); for (const e of lv[k]) { ctx.moveTo(e[0][0], e[0][1]); for (const v of e) ctx.lineTo(v[0], v[1]); ctx.closePath(); } }, { color: col, dir: .3 + k * .4, size: .5, len: .5, vary: .5, alpha: .85 }));
    for (let i = 0; i < 160; i++) { const x = (R() - .5) * 1300, z = -150 + R() * 1500, q = g(x, z); if (q[1] > 1990 || q[1] < 0 || hyp(x, z - 5) < 75) continue; const a = R() * PI, L = (18 + 22 * R()) * q[2]; ln(p, [[q[0] - cos(a) * L / 2, q[1] - sin(a) * L / 2 * .6], [q[0] + cos(a) * L / 2, q[1] + sin(a) * L / 2 * .6]], { color: R() < .5 ? C.needle : C.litterDk, w: 2, press: .55, taper: [.2, .3], wobble: .4, medium: 'crayon' }); }
    // roots of the near trunk spreading on the floor, and moss islands
    for (const [x, z, r] of S.TRUNKS.slice(0, 2)) for (let k = 0; k < 3; k++) { const a = PI * (.65 + k * .3) + (hash(x, k, 2) - .5) * .3, pts = []; for (let j = 0; j <= 6; j++) { const d = r * (.9 + j * .45); pts.push(g(x + cos(a) * d, z - sin(a) * d * .8)); } const s = pts[0][2]; p.mass(pts.map((q, j) => [q[0] - 22 * s * (1 - j / 7), q[1]]).concat(pts.slice().reverse().map((q, j) => [q[0] + 22 * s * (j / 7), q[1] + 6 * s])), { color: mixc(C.bark, C.moss, .25), dir: a, size: .6, len: .7 }); }
    const isl = [[-420, 600, 110], [310, 820, 150], [-150, 1350, 130], [520, 320, 90], [-560, 160, 70]]; for (const [x, z, r] of isl) { const q = g(x, z), s = q[2]; p.mass(lump(q[0], q[1], r * s, r * s * .45, r * s * .5, x, .25), { color: mixc(C.moss, C.litter, .35), dir: 0, size: .6, len: .6, vary: .55, alpha: .9 }); }
  };

  /* ------------------------------------------------------------- the moss carpet */
  // sprig: one haircap moss shoot seen from the side: a short stalk, narrow leaves crowded into a star at the top. Adds blades (sheet px).
  function sprigBlades(out, bx, by, tx, ty, s, seed) {
    const dx = tx - bx, dy = ty - by, L = hyp(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux, n = 6 + (hash(seed, 1, 1) * 4 | 0);
    for (let i = 0; i < n; i++) {
      const u = .45 + .55 * i / n, side = i % 2 ? 1 : -1, ax = bx + dx * u, ay = by + dy * u, ll = L * (.3 + .25 * hash(seed, i, 2)) * (1.2 - u * .5), sp = (.55 + .6 * hash(seed, i, 4)) * side;
      const ex = ax + (ux * .55 + nx * sp) * ll, ey = ay + (uy * .55 + ny * sp) * ll, wd = max(.6, s * .2);
      out.push([ax - nx * wd, ay - ny * wd, ex, ey, ax + nx * wd, ay + ny * wd]);
    }
    const wd = max(.7, s * .16); out.push([bx - nx * wd, by - ny * wd, tx, ty, bx + nx * wd, by + ny * wd]);
  }
  const triPath = list => ctx => { ctx.beginPath(); for (const b of list) { ctx.moveTo(b[0], b[1]); ctx.quadraticCurveTo((b[0] + b[4]) / 2 + (b[2] - b[0]) * .4, (b[1] + b[5]) / 2 + (b[3] - b[1]) * .4, b[2], b[3]); ctx.quadraticCurveTo((b[0] + b[4]) / 2 + (b[2] - b[4]) * .4, (b[1] + b[5]) / 2 + (b[3] - b[5]) * .4, b[4], b[5]); ctx.closePath(); } };
  function hull(pts) { const a = pts.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]), cr = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]), lo = [], up = []; for (const p of a) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (let i = a.length - 1; i >= 0; i--) { const p = a[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); } return lo.slice(0, -1).concat(up.slice(0, -1)); }
  // a hump is a squashed dome; its outline on the sheet is the hull of its surface, from any camera
  function humpOutline(cam, h) {
    const [x, z, r, hh, sd] = h, pts = [];
    for (let i = 0; i <= 4; i++) { const th = i / 4 * PI / 2, rr = r * sin(th) || .01, yy = hh * Math.pow(cos(th), .75); for (let j = 0; j < 18; j++) { const f = j / 18 * PI * 2, wob = 1 + .09 * sin(f * 3 + sd) + .05 * sin(f * 7 + sd * 2); const q = cam.P(x + cos(f) * rr * wob, yy, z + sin(f) * rr * wob); if (q[3] < 3) return []; pts.push([q[0], q[1], q[2], q[3]]); } }
    return hull(pts);
  }
  // the carpet: humps back to front, each a cushion with a fringe of shoots on its rim and stars on its face.
  // part 'back' = behind the match head (z > -2), 'front' = nearer (drawn over the stick), 'all'.
  S.drawMoss = function (p, cam, o = {}) {
    const wide = cam.o.focus > 300, part = o.part || 'all';
    if (part !== 'front') S._rims = [];
    const hs = HUMPS.map(h => [cam.P(h[0], h[3] * .5, h[1])[3], h]).sort((a, b) => b[0] - a[0]).filter(([zc, h]) => part === 'all' || (part === 'back' ? h[1] > -2 : h[1] <= -2));
    p.layer('moss-' + part, { depth: wide ? .7 : .85, still: o.still, every: 4 });
    if (part !== 'front') { // the bed the humps grow out of
      const ring = []; for (let i = 0; i < 32; i++) { const a = i / 32 * PI * 2, rr = 1 + .12 * noise1(i * .7, 3); ring.push(cam.P(4 + cos(a) * 74 * rr, 1.2, 6 + sin(a) * 56 * rr)); }
      const sh = wide ? ring.map(q => [q[0], q[1]]) : (() => { const back = ring.filter(q => q[3] > 60).sort((a, b) => a[0] - b[0]); return [[-40, back[0][1] + 10], ...back.map(q => [q[0], q[1] + 8]), [1120, back[back.length - 1][1] + 10], [1120, 1960], [-40, 1960]]; })();
      const top = min(...sh.map(q => q[1]));
      p.mass(sh, { color: { lin: [0, top, 0, wide ? top + 300 : 1920], stops: [[0, mixc(C.olive, C.paper, wide ? 0 : .25)], [.3, C.moss], [1, C.mossDk]] }, dir: 0, len: .6, size: .7, vary: .5, soft: wide ? 0 : 6 });
    }
    const stars = [[], [], []], soft3 = [], lines = []; let budget = wide ? 900 : 1400;
    for (const [zc, h] of hs) {
      const [x, z, r, hh, sd] = h, hl = humpOutline(cam, h); if (hl.length < 3) continue;
      const xs = hl.map(q => q[0]), ys = hl.map(q => q[1]), x0 = min(...xs), x1 = max(...xs), y0 = min(...ys), y1 = max(...ys); if (x1 < -60 || x0 > 1140 || y0 > 1980 || y1 < -60) continue;
      const c = cam.P(x, hh * .6, z), s = c[2], bl = soft(cam, c[3]), lit = clamp(.5 + .5 * noise1(x * .05 + z * .03, 5)), col = mixc(mixc(C.moss, C.olive, hash(sd, 1, 9) * .7), C.mossLt, lit * .35), hz = wide ? 0 : clamp((c[3] - 140) / 400, 0, .55);
      const top = mixc(mixc(col, '#c8cf92', .5), C.paper, hz), mid = mixc(col, C.paper, hz * .6), bot = mixc(C.mossDk, col, .2);
      p.mass(hl.map(q => [q[0], q[1]]), { color: { lin: [0, y0, 0, y1], stops: [[0, top], [.35, mid], [1, bot]] }, around: [c[0], (y0 + y1) / 2 + (y1 - y0) * .2], len: .42, size: wide ? .4 : .55, vary: .6, soft: bl });
      if (!wide && s > 6) p.shade(hl.filter(q => q[0] > c[0] - (x1 - x0) * .1).map(q => [q[0], q[1]]).concat([[c[0], y1]]), { color: C.mossDk, alpha: .35, soft: (x1 - x0) * .12 + bl });
      // the rim: the upper half of the outline, where shoots stand against what is behind
      const cy = (y0 + y1) / 2, rim = hl.filter(q => q[1] < cy + (y1 - y0) * .05).sort((a, b) => a[0] - b[0]);
      if (bl > 9) { for (let i = 0; i < rim.length; i += 2) { const q = rim[i]; sprigBlades(soft3, q[0], q[1] + 4, q[0] + (q[0] - c[0]) * .05, q[1] - 2.4 * q[2], q[2], sd + i); } continue; }
      if (s < 5) { if (s > 1.5) p.dust(c[0], (y0 + y1) / 2, (x1 - x0) * .42, { color: mixc(C.mossLt, C.sageLt, .3), n: Math.round(min(60, (x1 - x0) * .5)), seed: sd, size: .8 }); continue; }
      let acc = 0, last = rim[0];
      for (const q of rim) {
        acc += hyp(q[0] - last[0], q[1] - last[1]); last = q; const step = 1.1 * q[2]; if (acc < step) continue; acc = 0;
        const ht = (1.5 + 1.6 * hash(sd, q[0] | 0, 3)) * q[2], nx = (q[0] - c[0]), ny = (q[1] - cy), nl = hyp(nx, ny) || 1, lean = .25 * nx / nl;
        const bx = q[0], by = q[1] + .6 * q[2], tx = bx + lean * ht, ty = by - ht;
        sprigBlades(stars[hash(sd, bx | 0, 4) < .35 ? 0 : hash(sd, bx | 0, 4) < .75 ? 1 : 2], bx, by, tx, ty, q[2], sd * 31 + (bx | 0));
        S._rims.push([[bx, by], [tx, ty], q[2], q[3]]);
        if (budget > 0 && q[2] > 8) { lines.push([[[bx, by, .5], [lerp(bx, tx, .6), lerp(by, ty, .6), 1], [tx, ty, .4]], q[2], hash(sd, bx | 0, 5)]); budget--; }
      }
      // stars on the face of the cushion
      if (s > 7) { const n = min(30, Math.round((x1 - x0) * (y1 - y0) / (16 * s * s))); for (let i = 0; i < n && budget > 0; i++) { const u = hash(sd, i, 11), v = hash(sd, i, 12), px = lerp(x0, x1, .12 + .76 * u), py = lerp(cy - (y1 - y0) * .25, y1 - (y1 - y0) * .15, v), k = s * (.7 + .5 * hash(sd, i, 13)); if (!inside2(hl, px, py)) continue; const a0 = hash(sd, i, 14) * PI; for (let j = 0; j < 3; j++) { const a = a0 + j * PI / 3; lines.push([[[px - cos(a) * k, py - sin(a) * k * .6, .5], [px + cos(a) * k, py + sin(a) * k * .6, .5]], s * .7, .8 + .2 * v]); } budget -= 3; } }
    }
    const fine = wide ? 0 : 1.2;
    if (!wide && part === 'front') { const R = rng(77), near = [[], []]; for (let i = 0; i < 46; i++) { const v = Math.pow(R(), .7), x = R() * 1180 - 50, y = lerp(1330, 1990, v), sz = lerp(60, 320, v) * (.6 + .6 * R()); sprigBlades(near[R() < .5 ? 0 : 1], x, y + sz * .3, x + (R() - .5) * sz * .4, y - sz, sz / 9, 500 + i); } p.mass(triPath(near[0]), { color: mixc(C.moss, C.mossDk, .5), dir: -PI / 2, size: 1, len: .8, vary: .35, alpha: .8, soft: 16 }); p.mass(triPath(near[1]), { color: mixc(C.moss, '#a8b276', .35), dir: -PI / 2, size: 1, len: .8, vary: .35, alpha: .75, soft: 22 }); }
    if (soft3.length) p.mass(triPath(soft3), { color: mixc(C.moss, C.mossDk, .35), dir: -PI / 2, size: .7, len: .6, vary: .4, alpha: .85, soft: 12 });
    p.mass(triPath(stars[0]), { color: C.mossDk, dir: -PI / 2, size: .36, len: .42, vary: .45, alpha: .95, soft: fine });
    p.mass(triPath(stars[1]), { color: mixc(C.moss, C.olive, .35), dir: -PI / 2, size: .36, len: .42, vary: .45, alpha: .95, soft: fine });
    p.mass(triPath(stars[2]), { color: mixc(C.mossLt, '#c8cf92', .35), dir: -PI / 2, size: .36, len: .42, vary: .45, alpha: .95, soft: fine });
    for (const [pts, s, tone] of lines) ln(p, pts, { color: tone < .45 ? C.mossDk : tone < .8 ? C.olive : C.mossLt, w: clamp(s * .14, 1.3, 5), press: .55, taper: [.15, .4], wobble: .5, medium: 'crayon' });
    if (wide) { const ring = []; for (let i = 0; i <= 32; i++) { const a = i / 32 * PI * 2, rr = 1 + .12 * noise1((i % 32) * .7, 3); const q = cam.P(4 + cos(a) * 74 * rr, 1.2, 6 + sin(a) * 56 * rr); ring.push([q[0], q[1], .6 + .4 * hash(i, 1, 1)]); } ln(p, ring.slice(10, 24), { color: C.mossDk, w: 2.2, press: .45, taper: [.3, .3], wobble: 1.4 }); }
  };
  function inside2(poly, x, y) { let w = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) w = !w; } return w; }
  // light on the rims of nearby shoots: pos = flame centre [x,y] px, k = brightness 0..1, R = reach in px
  S.drawRimLight = function (p, cam, pos, k, R, o = {}) {
    if (k < .02) return; let n = 0;
    p.shade(lump(pos[0], pos[1] + R * .25, R * .75, R * .45, R * .35, 3, .1, 16), { color: C.glow, alpha: .45 * k, soft: R * .25, mode: 'screen' });
    for (const [b, t, s, zc] of (S._rims || [])) {
      const mx = lerp(b[0], t[0], .7), my = lerp(b[1], t[1], .7), d = hyp(mx - pos[0], my - pos[1]); if (d > R) continue;
      const a = k * Math.pow(1 - d / R, 1.5); if (a < .05) continue; const side = mx < pos[0] ? 1 : -1, w = clamp(s * .18, 1.4, 6);
      ln(p, [[lerp(b[0], t[0], .35) + side * w, lerp(b[1], t[1], .35)], [t[0] + side * w * .5, t[1]]], { color: a > .5 ? C.glow : C.honey, w, press: .5 + .45 * a, alpha: min(1, a * 1.4), taper: [.3, .25], wobble: .4, medium: 'crayon' });
      if (++n > 70) break;
    }
  };

  // the strand the flame snaps at. lit 0..1 turns its edge gold; burnt 0..1 darkens its tip a little.
  S.drawStrand = function (p, cam, o = {}) {
    const b = cam.P(...S.STRAND.base), t = cam.P(...S.STRAND.top), s = b[2], G = [];
    sprigBlades(G, b[0], b[1], t[0], t[1], s * 2.2, 77);
    p.mass(triPath(G), { color: mixc(C.moss, C.mossLt, .3), dir: -PI / 2 - .2, size: .38, len: .45, vary: .4 });
    ln(p, [[b[0], b[1], .6], [lerp(b[0], t[0], .5), lerp(b[1], t[1], .5), 1], [t[0], t[1], .4]], { color: C.mossDk, w: clamp(s * .2, 1.5, 6), press: .6, taper: [.1, .5], wobble: .4 });
    S.STRAND.px = { b, t, s, blades: G };
  };
  /* ------------------------------------------------------------- the match */
  // m: {head:[x,y,z], dir, char 0..1 (how much of the stick is burnt black), burnt 0..1 (head black), ember 0..1}
  S.matchPose = (o = {}) => Object.assign({ head: HEAD.slice(), dir: MDIR.slice(), char: 0, burnt: .2, ember: 0 }, o);
  S.drawMatch = function (p, cam, m, o = {}) {
    const L = S.MATCH.len, T = S.MATCH.thick, h = m.head, d = m.dir, up = [0, 1, 0];
    // a side vector across the stick, roughly horizontal
    let sx = d[2], sz = -d[0]; const sl = hyp(sx, sz) || 1; sx /= sl; sz /= sl;
    const at = u => [h[0] + d[0] * u, h[1] + d[1] * u, h[2] + d[2] * u];
    const N = 12, Lft = [], Rgt = [], Top = []; for (let i = 0; i <= N; i++) { const u = 1.2 + (L - 1.2) * i / N, c = at(u), a = cam.P(c[0] + sx * T * .5, c[1] + T * .5, c[2] + sz * T * .5), b = cam.P(c[0] - sx * T * .5, c[1] + T * .5, c[2] - sz * T * .5), e = cam.P(c[0] - sx * T * .5, c[1] - T * .5, c[2] - sz * T * .5); Lft.push(a); Rgt.push(b); Top.push(e); }
    const zc = cam.P(...h)[3], bl = soft(cam, zc) * .6;
    // shadow on the moss (its own layer, so it glazes over what is below)
    p.layer('match-shadow', { depth: .5, every: o.every || 3, still: o.still });
    const g0 = cam.P(h[0] + 1, mossH(h[0], h[2]) + .2, h[2] + 1.5), g1 = cam.P(...at(L).map((v, i) => i === 1 ? 0 : v));
    p.shade([[g0[0], g0[1]], [g1[0], g1[1]], [g1[0] + 10, g1[1] + 30], [g0[0] + 8, g0[1] + 10]], { color: C.mossDk, alpha: .5, soft: 12 * g0[2] / 10 + 4 });
    p.layer('match', { depth: .95, every: o.every || 3, still: o.still });
    // stick: top face light, side face shaded
    const face = Lft.map(q => [q[0], q[1]]).concat(Rgt.slice().reverse().map(q => [q[0], q[1]]));
    const side = Rgt.map(q => [q[0], q[1]]).concat(Top.slice().reverse().map(q => [q[0], q[1]]));
    p.mass(side, { sharp: true, color: C.stickDk, dir: Math.atan2(Rgt[N][1] - Rgt[0][1], Rgt[N][0] - Rgt[0][0]), size: .5, len: .8, vary: .25, soft: bl });
    p.mass(face, { sharp: true, color: { lin: [Lft[0][0], Lft[0][1], Lft[N][0], Lft[N][1]], stops: [[0, mixc(C.stick, C.strawLt, .3)], [1, C.stick]] }, dir: Math.atan2(Lft[N][1] - Lft[0][1], Lft[N][0] - Lft[0][0]), size: .5, len: .8, vary: .22, soft: bl });
    // burnt part of the stick next to the head
    const ch = clamp(m.char) * 11; if (ch > .2) { const k = Math.max(1, Math.round(ch / (L - 1.2) * N)); const cl = Lft.slice(0, k + 1).map(q => [q[0], q[1]]).concat(Top.slice(0, k + 1).reverse().map(q => [q[0], q[1]])); p.mass(cl, { color: { lin: [Lft[0][0], Lft[0][1], Lft[k][0], Lft[k][1]], stops: [[0, C.char], [.7, C.char], [1, '#6b5a48']] }, dir: 0, size: .45, len: .6, vary: .3 }); }
    // pencil edges
    const lw = clamp(Lft[0][2] * .1, 1.6, 4.4);
    ln(p, Lft.map((q, i) => [q[0], q[1], .5 + .5 * hash(i, 3, 3)]), { color: C.ink, w: lw, press: .6, taper: [.05, .2], wobble: .8 });
    ln(p, Top.map((q, i) => [q[0], q[1], .6 + .4 * hash(i, 4, 3)]), { color: C.ink, w: lw * 1.15, press: .7, taper: [.05, .2], wobble: .8 });
    // the head: a little swollen blob over the stick end
    const hc = cam.P(...h), s = hc[2], dp = cam.P(...at(2.6)), ax = Math.atan2(dp[1] - hc[1], dp[0] - hc[0]), hl = 2.2 * s, hw = 1.65 * s;
    const blob = []; for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, r = 1 + .05 * sin(a * 3 + 1); blob.push([hc[0] + (cos(a) * hl * r) * cos(ax) - (sin(a) * hw * r) * sin(ax) + cos(ax) * hl * .25, hc[1] + (cos(a) * hl * r) * sin(ax) + (sin(a) * hw * r) * cos(ax) + sin(ax) * hl * .25]); }
    const hcol = mixc(mixc(C.head, C.headDk, .4), C.char, clamp(m.burnt));
    p.mass(blob, { color: { rad: [hc[0] - hw * .3, hc[1] - hw * .5, hl * 1.4], stops: [[0, mixc(hcol, '#a2563f', .4 * (1 - m.burnt))], [1, hcol]] }, around: [hc[0], hc[1]], size: .4, len: .4, vary: .3, soft: bl });
    if (m.ember > .02) p.shade(blob, { color: C.ember, alpha: .55 * m.ember, soft: hw * .2, mode: 'screen' });
    ln(p, blob.concat([blob[0]]).map((q, i) => [q[0], q[1], .6 + .4 * hash(i, 9, 1)]), { color: C.char, w: lw * 1.1, press: .6, taper: [.1, .1], wobble: .6 });
    if (m.burnt > .7 && s > 8) for (let i = 0; i < 3; i++) { const a = -1.2 + i * .9; ln(p, [[hc[0] + cos(a) * hw * .3, hc[1] + sin(a) * hw * .3], [hc[0] + cos(a + .4) * hw * .8, hc[1] + sin(a + .4) * hw * .8]], { color: '#5d554f', w: lw * .7, press: .5, wobble: .4 }); }
    S.MATCH.px = { head: hc, top: [hc[0], hc[1] - hw * .7], s };
    return S.MATCH.px;
  };

  /* ------------------------------------------------------------- the dry grass blade */
  S.drawGrass = function (p, cam, o = {}) {
    const P3 = S.GRASS.pts.map(q => cam.P(...q)), zc = P3[3][3], s = P3[3][2], bl = soft(cam, zc) * .4, d = max(.6, cam.depth(zc));
    p.layer('grass', { depth: d * .95, still: o.still, every: 4 });
    const pts = spline(P3.map(q => [q[0], q[1]]), 6, false); const n = pts.length, W0 = max(4, S.GRASS.w * s * .5);
    const lf = [], rt = []; for (let i = 0; i < n; i++) { const a = pts[max(0, i - 1)], b = pts[min(n - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = hyp(tx, ty) || 1, u = i / (n - 1), w = W0 * (1 - u * .82) * (1 + .1 * sin(u * 9)); lf.push([pts[i][0] - ty / l * w, pts[i][1] + tx / l * w]); rt.push([pts[i][0] + ty / l * w * .7, pts[i][1] - tx / l * w * .7]); }
    p.mass(lf.concat(rt.slice().reverse()), { color: { lin: [pts[0][0], pts[0][1], pts[n - 1][0], pts[n - 1][1]], stops: [[0, C.strawDk], [.35, C.straw], [.8, C.strawLt], [1, C.straw]] }, dir: -PI / 2, len: 1, size: .5, vary: .3, soft: bl * .7 });
    // the fold down the middle, darker under the bend
    p.shade(rt.slice(Math.round(n * .55)).concat(pts.slice(Math.round(n * .55)).reverse()), { color: C.strawDk, alpha: .55, soft: 2 + bl * .5 });
    const lw = clamp(s * .13, 2.2, 4.2);
    ln(p, lf.map((q, i) => [q[0], q[1], .5 + .5 * hash(i, 1, 4)]), { color: mixc(C.ink, C.strawDk, .3), w: lw, press: .62 * (.4 + .6 * d), taper: [.05, .3], wobble: .7 });
    ln(p, rt.slice(Math.round(n * .3)).map((q, i) => [q[0], q[1], .4 + .5 * hash(i, 2, 4)]), { color: C.strawDk, w: lw * .8, press: .5 * (.4 + .6 * d), taper: [.2, .3], wobble: .8 });
    ln(p, pts.slice(2, Math.round(n * .8)).map(q => [q[0], q[1], .6]), { color: C.strawDk, w: lw * .6, press: .35 * d, taper: [.3, .3], wobble: .6, medium: 'graphite' });
    return { tip: pts[n - 1], top: pts[Math.round(n * .6)] };
  };

  /* ------------------------------------------------------------- the small flower */
  // o.F: which flower (default the one beside the match). o.smile 0..1: the cup turns up toward the light and opens,
  // so the near lip of its mouth becomes a clear upward arc. No face: the smile is the petals' own curve.
  S.drawFlower = function (p, cam, o = {}) {
    const F = o.F || S.FLOWER, sm = clamp(o.smile || 0), lift = sm * 1.4;
    const stem3 = F.stem.map((q, i, a) => { const u = i / (a.length - 1); return [q[0] + sm * .8 * u * u, q[1] + lift * u * u, q[2]]; });
    const st = stem3.map(q => cam.P(...q)), hc = cam.P(F.head[0] + sm * .8, F.head[1] + lift, F.head[2]), s = hc[2], zc = hc[3];
    if (hc[0] < -120 || hc[0] > 1200 || hc[1] < -120 || st[0][1] > 2050 || zc < 5) return null;
    const bl = soft(cam, zc) * .35, d = max(.55, cam.depth(zc)), lw = clamp(s * .14, 1.5, 4.5);
    p.layer(o.name || 'flower', { depth: d * .9, still: o.still, every: 4 });
    // trefoil leaves: three hearts folded a little, at the foot
    for (const [x, y, z, rot] of F.leaves) {
      const c = cam.P(x, y, z), k = c[2] * 4.6, sq = .62;
      for (let j = 0; j < 3; j++) { const a = rot - PI / 2 + (j - 1) * 2.05, cx = c[0] + cos(a) * k * .55, cy = c[1] + sin(a) * k * .55 * sq, hs = []; for (let i = 0; i <= 12; i++) { const t = i / 12 * PI * 2, r = k * .5 * (1 - .35 * Math.pow(abs(sin(t / 2)), 8)) * (1 + .08 * cos(2 * t)), lx = cos(t) * r, ly = sin(t) * r * .82 + abs(sin(t)) * 0; hs.push([cx + (lx * cos(a) - ly * sin(a)), cy + (lx * sin(a) + ly * cos(a)) * sq]); }
        p.mass(hs, { color: j === 1 ? mixc(C.leaf, C.sageLt, .2) : C.leaf, around: [c[0], c[1]], size: .4, len: .45, vary: .35, soft: bl });
        ln(p, [[c[0], c[1], .4], [cx + cos(a) * k * .3, cy + sin(a) * k * .3 * sq, .7]], { color: C.leafDk, w: lw * .7, press: .45 * d, taper: [.2, .5] }); }
      ln(p, [[c[0], c[1]], [c[0] + 2, c[1] + 6 * c[2]]], { color: C.leafDk, w: lw, press: .5 * d });
    }
    // stem
    const sp = spline(st.map(q => [q[0], q[1]]), 6, false); ln(p, sp.map((q, i) => [q[0], q[1], .9 - .3 * i / sp.length]), { color: mixc(C.leafDk, C.vein, .25), w: clamp(s * .55, 1.6, 9), press: .75, taper: [.05, .1], wobble: .5 });
    // the cup, tipped over to the left: u runs from the stem to the open mouth, v across it.
    // The near lip of the mouth curves upward like a smile: that is all the flower's expression.
    const r = F.r * s * (1 + .06 * sm), cx = hc[0], cy = hc[1], tl = lerp(F.tilt, F.smileTilt ?? -1.62, sm) + (o.giggle || 0), ax = [cos(tl), sin(tl)], ay = [-sin(tl), cos(tl)];
    const at = (u, v) => [cx + (ax[0] * u + ay[0] * v) * r, cy + (ax[1] * u + ay[1] * v) * r];
    const mouthC = .86, mu = .26 + .17 * sm; // centre of the mouth along u, its half-depth (how much we see into it)
    const body = [at(-.12, 0), at(-.02, -.3), at(.3, -.78), at(.62, -1.0), at(mouthC, -1.04)];
    for (let i = 0; i <= 10; i++) { const a = PI + i / 10 * PI, sc = 1 + .07 * Math.pow(abs(sin(i / 10 * PI * 2.5)), 2); body.push(at(mouthC + cos(a) * mu * -1 * sc, sin(a) * -1.04 * sc)); }
    body.push(at(.62, 1.0), at(.3, .78), at(-.02, .3));
    p.mass(body, { color: { lin: [...at(0, 0), ...at(1, 0)], stops: [[0, C.petalShade], [.5, C.petal], [1, '#fbf8f0']] }, dir: tl, size: .38, len: .4, vary: .22, soft: bl });
    // into the mouth: the far petals' inner faces, warm in the middle
    const mouth = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * PI * 2, sc = 1 + (cos(a) > 0 ? .08 * Math.pow(abs(sin(a * 2.5)), 2) : 0); mouth.push(at(mouthC + cos(a) * mu * sc, sin(a) * 1.02 * sc)); }
    p.mass(mouth, { color: { rad: [...at(mouthC - .05, 0), r * .9], stops: [[0, '#e9e0a8'], [.35, '#f4eedc'], [1, '#fbf8f1']] }, around: at(mouthC, 0), size: .35, len: .35, vary: .2, soft: bl });
    p.shade([at(mouthC - .2, -.2), at(mouthC - .1, .25), at(mouthC + .05, .1), at(mouthC - .05, -.25)], { color: '#c9b35c', alpha: .5, soft: r * .08 });
    if (d > .4) for (const v of [-.55, -.18, .2, .58]) { const e = at(mouthC - mu * .85 * Math.sqrt(1 - v * v), v * 1.02); const q0 = at(-.05, v * .2); ln(p, [[...q0, .3], [...at(.4, v * .7), .8], [...e, .3]], { color: C.vein, w: lw * .55, press: .5 * d, taper: [.2, .3], wobble: .3 }); }
    // outline: the body and the near lip (the smile)
    ln(p, body.slice(0, 5).map(q => [q[0], q[1], .6]), { color: mixc(C.ink, C.vein, .3), w: lw, press: .55 * d, taper: [.1, .2], wobble: .5 });
    ln(p, body.slice(body.length - 3).concat([body[0]]).reverse().map(q => [q[0], q[1], .6]), { color: mixc(C.ink, C.vein, .3), w: lw, press: .55 * d, taper: [.1, .2], wobble: .5 });
    ln(p, mouth.slice(4, 13).map((q, i) => [q[0], q[1], .5 + .5 * sin(i / 8 * PI)]), { color: mixc(C.ink, C.vein, .45), w: lw * (1.05 + .35 * sm), press: (.6 + .2 * sm) * d, taper: [.15, .15], wobble: .5 });
    ln(p, mouth.slice(12).concat(mouth.slice(0, 5)).map(q => [q[0], q[1], .5]), { color: C.petalShade, w: lw * .8, press: .45 * d, taper: [.2, .2], wobble: .5 });
    // sepals where the stem meets the cup
    p.mass([at(-.3, 0), at(-.02, -.22), at(.12, -.05), at(.12, .05), at(-.02, .22)], { color: C.leafDk, dir: tl, size: .35, len: .4 });
    return { head: [cx, cy], r };
  };

  /* ------------------------------------------------------------- the hand: thumb and index finger */
  // A finger is a chain of bones: base point, direction, segment lengths, how much each joint curls toward the pad side,
  // and widths at base / joints / tip (px at k = 1). Its outline gets knuckles on the back, soft pads underneath, a rounded tip,
  // and a nail seen from the side.
  function fingerGeo(base, a0, lens, bends, widths, vs) {
    const J = [base.slice()]; let a = a0; const angs = [a];
    for (let i = 0; i < lens.length; i++) { const q = J[i]; J.push([q[0] + cos(a) * lens[i], q[1] + sin(a) * lens[i]]); if (i < bends.length) a += vs * bends[i]; angs.push(a); }
    const c = spline(J, 12, false), n = c.length, cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + hyp(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
    const tot = cum[n - 1], jl = [0]; for (const L of lens) jl.push(jl[jl.length - 1] + L);
    const wAt = sd => { for (let i = 0; i < jl.length - 1; i++) if (sd <= jl[i + 1]) return lerp(widths[i], widths[i + 1], (sd - jl[i]) / lens[i]); return widths[widths.length - 1]; };
    const D = [], V = [], fr = [];
    for (let i = 0; i < n; i++) {
      const p0 = c[max(0, i - 1)], p1 = c[min(n - 1, i + 1)], tx = p1[0] - p0[0], ty = p1[1] - p0[1], tl = hyp(tx, ty) || 1, t = [tx / tl, ty / tl], nv = [-t[1] * vs, t[0] * vs];
      const sd = cum[i] / tot * jl[jl.length - 1]; let w = wAt(sd) * .5, bumpD = 0, bumpV = 0;
      for (let j = 1; j < jl.length - 1; j++) { const d = (sd - jl[j]) / (lens[j] * .22); bumpD += .05 * Math.exp(-d * d); bumpV -= .06 * Math.exp(-d * d); }
      for (let j = 0; j < lens.length; j++) { const m = (sd - (jl[j] + lens[j] * .58)) / (lens[j] * .3); bumpV += .07 * Math.exp(-m * m); }
      D.push([c[i][0] - nv[0] * w * (1 + bumpD), c[i][1] - nv[1] * w * (1 + bumpD)]); V.push([c[i][0] + nv[0] * w * (1 + bumpV), c[i][1] + nv[1] * w * (1 + bumpV)]); fr.push({ c: c[i], t, nv, w, sd });
    }
    // the tip: a rounded cap, the pad side fuller than the nail side
    const e = fr[n - 1], cap = []; for (let k = 1; k < 12; k++) { const th = k / 12 * PI, cx = e.c[0] - e.t[0] * e.w * .15, cy = e.c[1] - e.t[1] * e.w * .15, ext = e.w * (th > PI / 2 ? 1.08 : .98); cap.push([cx - e.nv[0] * e.w * cos(th) + e.t[0] * ext * sin(th), cy - e.nv[1] * e.w * cos(th) + e.t[1] * ext * sin(th)]); }
    const outline = D.concat(cap, V.slice().reverse());
    const pad = [e.c[0] + e.nv[0] * e.w * .35 + e.t[0] * e.w * .55, e.c[1] + e.nv[1] * e.w * .35 + e.t[1] * e.w * .55];
    return { J, c, D, V, cap, fr, outline, pad, jl, tot, e };
  }
  function drawFinger(p, G, o) {
    const { D, V, fr, outline, e } = G, mid = fr[Math.round(fr.length * .55)], n = fr.length, lw = o.lw;
    // skin: lit along the back, warmer and darker toward the pad side, rosy at the tip
    p.mass(outline, { color: { lin: [mid.c[0] - mid.nv[0] * mid.w, mid.c[1] - mid.nv[1] * mid.w, mid.c[0] + mid.nv[0] * mid.w, mid.c[1] + mid.nv[1] * mid.w], stops: [[0, C.skinLt], [.45, C.skin], [1, '#c98c70']] }, dir: Math.atan2(mid.t[1], mid.t[0]), size: .6, len: .7, vary: .25, soft: o.soft || 0 });
    p.shade(V.concat(fr.slice().reverse().map(f => [f.c[0] + f.nv[0] * f.w * .35, f.c[1] + f.nv[1] * f.w * .35])), { color: '#a86c55', alpha: .32, soft: e.w * .35 });
    p.shade(S.lump(e.c[0] + e.t[0] * e.w * .3 + e.nv[0] * e.w * .3, e.c[1] + e.t[1] * e.w * .3 + e.nv[1] * e.w * .3, e.w * .8, e.w * .7, e.w * .7, 4, .1, 12), { color: '#dc8f7a', alpha: .3, soft: e.w * .4 });
    p.lift(fr.slice(Math.round(n * .1), Math.round(n * .9)).map(f => [f.c[0] - f.nv[0] * f.w * .55, f.c[1] - f.nv[1] * f.w * .55]).concat(fr.slice(Math.round(n * .1), Math.round(n * .9)).reverse().map(f => [f.c[0] - f.nv[0] * f.w * .8, f.c[1] - f.nv[1] * f.w * .8])), { amount: .3, soft: e.w * .12 });
    // creases: on the back a few short wrinkles over each joint, underneath one fold
    for (let j = 1; j < G.jl.length - 1; j++) {
      const k = fr.reduce((b, f, i) => abs(f.sd - G.jl[j]) < abs(fr[b].sd - G.jl[j]) ? i : b, 0), f = fr[k];
      for (let m = -1; m <= 1; m++) { const o2 = m * f.w * .13, a = [f.c[0] - f.nv[0] * f.w * .92 + f.t[0] * o2, f.c[1] - f.nv[1] * f.w * .92 + f.t[1] * o2], b = [f.c[0] - f.nv[0] * f.w * .45 + f.t[0] * (o2 + f.w * .05), f.c[1] - f.nv[1] * f.w * .45 + f.t[1] * (o2 + f.w * .05)]; ln(p, [[a[0], a[1], .3], [lerp(a[0], b[0], .5) + f.t[0] * f.w * .04, lerp(a[1], b[1], .5) + f.t[1] * f.w * .04, .8], [b[0], b[1], .3]], { color: '#9a6550', w: lw * .7, press: .42 - abs(m) * .1, taper: [.3, .4], wobble: 1 }); }
      ln(p, [[f.c[0] + f.nv[0] * f.w * .98, f.c[1] + f.nv[1] * f.w * .98, .8], [f.c[0] + f.nv[0] * f.w * .7 - f.t[0] * f.w * .06, f.c[1] + f.nv[1] * f.w * .7 - f.t[1] * f.w * .06, .3]], { color: '#8e5a47', w: lw * .8, press: .5, taper: [.1, .6] });
    }
    // the nail, seen from the side: a narrow shell lying along the back of the last bone
    const L3 = G.jl[G.jl.length - 1] - G.jl[G.jl.length - 2], s0 = G.jl[G.jl.length - 2] + L3 * .42, nl = [], nr = [];
    for (let i = 0; i <= 8; i++) { const sd = s0 + (G.jl[G.jl.length - 1] - s0 + e.w * .25) * i / 8, f = fr.reduce((b, q, k) => abs(q.sd - sd) < abs(fr[b].sd - sd) ? k : b, 0), q = fr[f], u = i / 8, hw = Math.pow(sin(PI * Math.min(1, u * .95 + .05)), .5), ex = sd > G.jl[G.jl.length - 1] ? (sd - G.jl[G.jl.length - 1]) : 0, base = [q.c[0] + q.t[0] * ex, q.c[1] + q.t[1] * ex];
      nl.push([base[0] - q.nv[0] * q.w * (1.0 - .02), base[1] - q.nv[1] * q.w * (1.0 - .02)]); nr.push([base[0] - q.nv[0] * q.w * (1.0 - .46 * hw), base[1] - q.nv[1] * q.w * (1.0 - .46 * hw)]); }
    const nail = nl.concat(nr.slice().reverse());
    p.mass(nail, { color: { lin: [...nail[0], ...nail[8]], stops: [[0, '#e7b9a6'], [.75, C.nail], [1, '#f6eadf']] }, dir: Math.atan2(e.t[1], e.t[0]), size: .4, len: .45, vary: .2 });
    ln(p, nr.map((q, i) => [q[0], q[1], .4 + .4 * sin(i / 8 * PI)]), { color: '#a8705c', w: lw * .75, press: .5, taper: [.2, .2], wobble: .4 });
    ln(p, [nr[0], nl[0]].map(q => [q[0], q[1], .6]), { color: '#a8705c', w: lw * .7, press: .45 });
    // pencil outline: firm on the shadow side, broken on the lit back
    ln(p, V.concat(G.cap.slice().reverse().slice(0, 7)).reverse().map((q, i) => [q[0], q[1], .55 + .45 * hash(i, 3, o.seed)]), { color: C.ink, w: lw * 1.1, press: .66, taper: [.05, .25], wobble: .9 });
    const back = D.concat(G.cap.slice(0, 6)); for (const [a, b] of [[.0, .38], [.45, .78], [.84, 1]]) ln(p, back.slice(Math.round(a * (back.length - 1)), Math.round(b * (back.length - 1)) + 1).map((q, i) => [q[0], q[1], .45 + .4 * hash(i, 5, o.seed)]), { color: C.ink, w: lw * .9, press: .5, taper: [.3, .3], wobble: .9 });
  }
  // h: {x,y} sheet px, k scale, open 0..1, rot rad, mode 'pinch' (x,y = between the two pads, holding the stick end)
  //    or 'reach' (x,y = the index finger's pad, the hand coming down from the upper right, the finger gently curled)
  S.drawFingers = function (p, h, o = {}) {
    p.layer('hand', { depth: .9, every: o.every || 2 });
    const k = h.k ?? 1, op = h.open ?? 0, rot = h.rot ?? 0, reach = h.mode === 'reach';
    p.push(); p.translate(h.x, h.y); p.rotate(rot); p.scale(k);
    let ix, th;
    if (reach) {
      ix = fingerGeo([0, 0], 2.16, [380, 215, 160], [.22, .2], [176, 166, 152, 140], -1);
      th = fingerGeo([0, 0], 2.62 + op * .2, [300, 200], [.18], [212, 196, 178], 1);
      const d = [-ix.pad[0], -ix.pad[1]]; ix = fingerGeo(ix.J[0].map((v, i) => v + d[i]), 2.16, [380, 215, 160], [.22, .2], [176, 166, 152, 140], -1);
      const tb = [ix.J[1][0] + 250 + op * 60, ix.J[1][1] + 70 + op * 40]; th = fingerGeo([tb[0] + 420, tb[1] - 160], 2.78 + op * .15, [300, 200], [.2], [212, 196, 178], 1);
    } else {
      const g = 20 + op * 150;
      ix = fingerGeo([0, 0], 2.05 - op * .3, [380, 215, 160], [.14, .12], [176, 166, 152, 140], -1); const di = [-ix.pad[0] - 6, -ix.pad[1] - g * .5]; ix = fingerGeo(di, 2.05 - op * .3, [380, 215, 160], [.14, .12], [176, 166, 152, 140], -1);
      th = fingerGeo([0, 0], 3.3 + op * .25, [300, 200], [.16], [212, 196, 178], 1); const dt = [-th.pad[0] + 6, -th.pad[1] + g * .5]; th = fingerGeo(dt, 3.3 + op * .25, [300, 200], [.16], [212, 196, 178], 1);
    }
    const lw = 3.2 / Math.sqrt(k);
    drawFinger(p, th, { lw, seed: 2 });
    // the graphite smudge on the thumb pad: the same every time it appears
    { const f = th.fr[Math.round(th.fr.length * .82)]; p.shade(S.lump(f.c[0] + f.nv[0] * f.w * .55, f.c[1] + f.nv[1] * f.w * .55, f.w * .42, f.w * .26, f.w * .22, 9, .3, 12), { color: C.graphite, alpha: .45, soft: 10 }); }
    drawFinger(p, ix, { lw, seed: 1 });
    p.pop();
  };
})();
