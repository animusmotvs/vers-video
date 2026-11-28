// shots.js - LÁNG: the six shots, keyed to the verse lines in timing.js, and the per-frame entry point.
window.BIDE = window.BIDE || {};
(function () {
  const B = window.BIDE, A = B.anim, { clamp, lerp, hash, noise1, mixc, keys, ease, spline } = A;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, PI = Math.PI, hyp = Math.hypot;
  const S = B.LANG, C = S.C, L = S.L, POSE = S.POSE, pk = S.poseAt;
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

  /* ------------------------------------------------------------- one frame of the place */
  // st: {cam, still, match, flame pose, t, vision, hand, strandLit, rim}
  function place(p, st) {
    const cam = st.cam, still = st.still;
    p.paper(C.paper);
    S.drawBack(p, cam, { still });
    S.drawFloor(p, cam, { still });
    const smile = S.smileAt(st.t);
    S.FLOWERS.forEach((F, i) => S.drawFlower(p, cam, { F, name: 'flower' + i, still: still && (smile.k(F.delay) <= 0 || (smile.k(F.delay) >= 1 && !smile.g(F.delay))), smile: smile.k(F.delay), giggle: smile.g(F.delay) }));
    S.drawFlower(p, cam, { still: still && (smile.k(0) <= 0 || (smile.k(0) >= 1 && !smile.g(0))), smile: smile.k(0), giggle: smile.g(0) });
    const grass = S.drawGrass(p, cam, { still });
    S.drawMoss(p, cam, { still, part: 'back' });
    p.layer('strand', { depth: .95, every: 2, still: still && !st.strandLit }); S.drawStrand(p, cam);
    if (st.strandLit) { const q = S.STRAND.px, k = st.strandLit; p.line([[lerp(q.b[0], q.t[0], .35) + 4, lerp(q.b[1], q.t[1], .35)], [q.t[0] + 3, q.t[1]]], { color: k > .5 ? C.glow : C.honey, w: clamp(q.s * .35, 2, 9), press: .5 + .45 * k, alpha: min(1, k * 1.3), taper: [.3, .2], medium: 'crayon' }); } if (st.strandBurnt) { const q = S.STRAND.px; p.line([[q.t[0], q.t[1]], [lerp(q.b[0], q.t[0], .85), lerp(q.b[1], q.t[1], .85)]], { color: C.char, w: clamp(q.s * .25, 1.5, 6), press: .5 * st.strandBurnt, taper: [.1, .3] }); }
    const mp = S.drawMatch(p, cam, st.match, { still: still && !st.matchMoves, every: 3 });
    S.drawMoss(p, cam, { still, part: 'front' });
    let F = null;
    const P = st.flame, s = mp.s, heat = P ? P.heat * clamp(P.h / 14) : 0;
    if (P && P.h > .4) {
      // light on the moss rims around the flame
      p.layer('rim', { depth: .9, every: 2 });
      const Fs = S.flameShape(mp.top, s, P, st.t); if (Fs) S.drawRimLight(p, cam, Fs.centre, clamp(heat * 1.05 + (st.rimBoost || 0)), Fs.h * .5 + Fs.w * 1.6);
      F = S.drawFlame(p, mp.top, s, P, st.t, { every: 2 });
    } else if (st.rimBoost) { p.layer('rim', { depth: .9, every: 2 }); S.drawRimLight(p, cam, [mp.top[0] + 10 * s, mp.top[1] - 4 * s], st.rimBoost, 14 * s); }
    if (st.smoke) { p.layer('smoke', { depth: .8, every: 2 }); const k = st.smoke, pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push([mp.top[0] + sin(u * 5 + st.t * 1.3) * 18 * u * s * .1 + u * 30, mp.top[1] - u * 380 * k - 6, (1 - u) * .9]); } p.line(pts, { color: C.graphite, w: 2.2, press: .4 * (1 - k * .6), alpha: 1 - ss(.6, 1, k), taper: [.05, .6], wobble: 1.6, medium: 'graphite' }); }
    if (st.vision) drawVision(p, st, F, mp);
    if (st.hand) S.drawFingers(p, st.hand, { every: 2 });
    return { mp, F, grass };
  }

  /* ------------------------------------------------------------- the vision: the fire it dreams of */
  // the flame's own orange edge keeps going across the paper: one continuous stroke draws a row of fir crowns, then red hatching fills the sky.
  const FIRS = (() => { const R = k => hash(k, 4, 4); const out = []; let x = 1180; for (let i = 0; i < 7; i++) { const w = 150 + R(i) * 90, h = 380 + R(i + 9) * 380 - (i === 3 ? 0 : 0); out.push([x - w / 2, 1100 + R(i + 3) * 40, w, h]); x -= w * (.78 + .2 * R(i + 5)); } return out; })();
  function firLine() { // right to left along the row: up one side of each crown, tiered, down the other
    const pts = []; for (const [cx, by, w, h] of FIRS) { const tiers = 5; pts.push([cx + w * .55, by]); for (let j = 0; j < tiers; j++) { const u0 = j / tiers, u1 = (j + 1) / tiers, wy = by - h * u0 * .95; pts.push([cx + w * .5 * (1 - u0 * .85), wy - h * .02]); pts.push([cx + w * .18 * (1 - u1), by - h * u1 * .98 + h * .06]); } pts.push([cx, by - h]); for (let j = tiers - 1; j >= 0; j--) { const u0 = j / tiers, u1 = (j + 1) / tiers; pts.push([cx - w * .18 * (1 - u1), by - h * u1 * .98 + h * .06]); pts.push([cx - w * .5 * (1 - u0 * .85), by - h * u0 * .95 - h * .02]); } pts.push([cx - w * .55, by]); } return pts;
  }
  const FIRLINE = firLine();
  function drawVision(p, st, F, mp) {
    const v = st.vision, k1 = v.draw, k2 = v.fill, fade = v.fade ?? 0, al = 1 - fade; if (al <= 0) return;
    p.layer('vision-sky', { depth: .4, every: 2 });
    // the sky catching fire: deep red hatching above the crowns, filling from the treeline upward
    if (k2 > 0) {
      const top = lerp(1100, -40, ease.out(k2)), sky = FIRLINE.filter((_, i) => i % 2 === 0).map(q => [q[0], max(q[1], top)]);
      const area = [[1140, top], ...sky, [-60, top]];
      p.mass(area, { color: { lin: [0, 1100, 0, top], stops: [[0, C.red], [.5, mixc(C.red, C.redDeep, .5)], [1, C.redDeep]] }, alpha: .55 * al, dir: .9, len: .8, size: .8, vary: .45 });
      p.hatch(area, { color: C.redDeep, dir: .95, gap: 15, w: 3.4, press: .8 * al, medium: 'crayon', len: 90 });
      p.hatch(area, { color: C.red, dir: .35, gap: 22, w: 3, press: .7 * al, medium: 'crayon', len: 70 });
      // crowns glowing from inside
      for (const [cx, by, w, h] of FIRS) { const cr = [[cx - w * .5, by], [cx, by - h], [cx + w * .5, by]], q = ss(0, .6, k2); p.mass(cr, { color: { lin: [cx, by, cx, by - h], stops: [[0, C.red], [.6, C.edge], [1, C.honey]] }, alpha: .5 * al * q, dir: -PI / 2, size: .6, len: .6 }); p.hatch(cr, { color: C.edge, dir: -1.2, gap: 12, w: 3.2, press: .85 * al * q, medium: 'crayon' }); p.hatch(cr, { color: C.honey, dir: 1.3, gap: 18, w: 3, press: .7 * al * q, medium: 'crayon' }); }
    }
    // the line itself: from the flame's right edge, out to the side of the sheet and back along the crowns
    p.layer('vision-line', { depth: 1, every: 2 });
    const start = F ? F.R[Math.round(F.R.length * .45)] : mp.top, lead = [[start[0], start[1]], [start[0] + 140, start[1] - 40], [760, 1000], [1000, 1090], [1150, 1110]];
    const path = spline(lead, 6, false).concat(FIRLINE), n = Math.max(2, Math.round(path.length * clamp(k1)));
    if (k1 > 0) p.line(path.slice(0, n).map((q, i) => [q[0], q[1], .75 + .25 * sin(i * .7)]), { color: C.edge, w: 5.5, press: .85 * al, taper: [.02, k1 < 1 ? .02 : .1], wobble: 1.2, medium: 'crayon', alpha: al });
    // tongues of fire licking up from the crowns, drawn with the same hand
    if (k2 > .3) for (let i = 0; i < FIRS.length; i++) { const [cx, by, w, h] = FIRS[i], q = ss(.3 + i * .05, .8 + i * .03, k2); if (q <= 0) continue; for (let j = 0; j < 3; j++) { const x = cx + (j - 1) * w * .22, y = by - h * (.55 + .4 * (1 - abs(j - 1))), hh = (60 + 60 * hash(i, j, 3)) * q; p.line([[x - 14, y + 10, .4], [x + 10 * sin(st.t * 3 + i + j), y - hh * .6, 1], [x + 16, y - hh, .2]], { color: j === 1 ? C.honey : C.edge, w: 4.5, press: .75 * al, taper: [.1, .7], medium: 'crayon', alpha: al }); } }
  }

  /* ------------------------------------------------------------- the falling match (s1) */
  const HOLD = [0, 24, 0], HOLD_DIR = [.62, .5, .35];   // the burning match held by the end of its stick, head down-left
  function fall(t, T0, T1) {     // head position and stick direction while dropping and catching in the moss
    const H = S.HEAD, D0 = (() => { const l = hyp(...HOLD_DIR); return HOLD_DIR.map(v => v / l); })(), D1 = S.MATCH.dir;
    if (t <= T0) return { head: HOLD.slice(), dir: D0, moving: false };
    const u = clamp((t - T0) / (T1 - T0)), g = u * u * (1.15 - .15 * u), arc = sin(PI * u) * 6;
    const head = [lerp(HOLD[0], H[0], g) + arc * .4, lerp(HOLD[1], H[1], g) + arc, lerp(HOLD[2], H[2], g)];
    let dir = D0.map((v, i) => lerp(v, D1[i], ease.io(clamp(u * 1.1))));
    // after it lands: it tips once over the hump, rocks back and is caught
    if (t > T1) { const k = t - T1, rock = .3 * Math.exp(-3.6 * k) * sin(k * 9.5) * (k < 1.2 ? 1 : 0); dir = [D1[0], D1[1] + rock, D1[2]]; head[1] = S.HEAD[1] + max(0, sin(min(k * 9.5, PI))) * 1.6 * Math.exp(-4 * k); }
    const l = hyp(...dir); return { head, dir: dir.map(v => v / l), moving: t < T1 + 1.3 };
  }

  // "És mosolygott minden virág": from line 12 on, every flower turns its cup up and opens, one a moment after another, and stays so.
  S.smileAt = t => ({ k: (delay = 0) => ease.io(ss(L(12).t0 + .25 + delay, L(12).t0 + 1.65 + delay, t)),
    // and a small double nod as it settles: a chuckle, not a dance
    g: (delay = 0) => { const u = t - (L(12).t0 + 1.35 + delay); return u > 0 ? .07 * sin(u * 12.5) * Math.exp(-u * 2.4) : 0; } });

  /* ------------------------------------------------------------- shots */
  const SC = {};
  const close = () => S.camAt(0);
  SC.s1 = (p, t) => {
    const T0 = .55, T1 = 1.45, f = fall(t, T0, T1), l2 = L(2).t0;
    const flame = pk(t, [[0, { ...POSE.proud, h: 17, w: 6 }], [.45, { ...POSE.proud, h: 17, w: 6 }], [.75, 'swept', 'out'], [T1, 'swept'], [T1 + .18, 'crouch', 'snap'], [l2 - 1.3, 'crouch'], [l2 - 1.05, { ...POSE.crouch, h: 7, w: 7.8 }, 'io'], [l2 - .75, 'proud', 'settle'],
      [l2 + .5, { ...POSE.proud, lean: -.14, tip: -.16 }], [l2 + .9, { ...POSE.proud, lean: -.14, tip: -.16 }], [l2 + 1.2, { ...POSE.proud, lean: .05, curl: .55, h: 22 }, 'settle'], [l2 + 2.0, 'proud'], [l2 + 2.3, { ...POSE.proud, h: 23 }], [l2 + 2.6, 'proud', 'settle']]);
    const rel = ss(T0 - .05, T0 + .3, t), hand = t < 1.9 ? (() => { const cam = close(), l = hyp(...HOLD_DIR), g = HOLD.map((v, i) => v + HOLD_DIR[i] / l * 41), q = cam.P(...g), k = 1.5, away = ease.in(ss(T0 + .2, 1.9, t)); return { x: q[0] + away * 420, y: q[1] - away * 640, k, open: rel, rot: -.05 - away * .15 }; })() : null;
    return { cam: close(), still: true, match: S.matchPose({ head: f.head, dir: f.dir, burnt: .25 + .05 * t, char: .05 }), matchMoves: f.moving, flame, t, hand };
  };
  SC.s2 = (p, t) => {
    const a = L(3).t0, b = L(5).t0, c = L(6).t0, d = L(7).t0, mart = L(7).at('mart');
    const prT = { ...POSE.proud, h: 22, curl: .62 };
    const flame = pk(t, [
      [a - .3, 'proud'], [a + .1, { ...POSE.crouch, h: 15, w: 7, sit: .1 }, 'io'], [a + .95, 'tiptoe', 'out'], [a + 1.9, { ...POSE.tiptoe, h: 29.5, w: 4.1 }, 'io'], [a + 2.9, { ...POSE.tiptoe, h: 29.8, w: 4 }, 'io'], [a + 3.35, 'proud', 'settle'],
      [L(4).t0 + .9, prT, 'io'], [L(4).t0 + 1.9, prT], [b - .1, 'proud', 'io'],
      // stretch: tip over to the left, the cap arrives late; pause; swing to the right and catch the balance there
      [b + .5, { ...POSE.lookL, tip: .05 }, 'io'], [b + .85, 'lookL', 'out'], [b + 1.45, 'lookL'], [b + 1.85, { ...POSE.lookR, tip: -.15 }, 'io'], [b + 2.2, 'lookR', 'settle'], [c - .1, { ...POSE.proud, lean: .1 }, 'io'],
      // fidget: little stops, never an even rocking
      [c + .35, { ...POSE.proud, h: 24, w: 5.6 }, 'out'], [c + .55, 'proud', 'settle'], [c + 1.0, { ...POSE.proud, lean: .3, tip: .2, curl: .6 }, 'io'], [c + 1.25, { ...POSE.proud, lean: .3, tip: .25, curl: .6 }], [c + 1.55, { ...POSE.proud, lean: -.22, tip: -.3, curl: -.1 }, 'io'], [c + 1.95, { ...POSE.proud, lean: .05, curl: .9, tip: .1 }, 'io'], [c + 2.3, 'proud', 'settle'],
      [d + .4, { ...POSE.lookL, h: 20, lean: -.25 }, 'io'], [d + .95, { ...POSE.lookR, h: 20, lean: .22 }, 'io'], [mart - .55, { ...POSE.proud, lean: -.3, tip: -.25, h: 19, w: 6.6 }, 'io'], [mart, 'snap', 'snap'], [mart + .35, 'snap'], [mart + .75, 'proud', 'settle']]);
    const lit = ss(mart - .08, mart + .05, t) * (1 - ss(mart + .25, mart + 1.1, t));
    return { cam: close(), still: true, match: S.matchPose({ burnt: .5, char: .12 }), flame, t, strandLit: lit, strandBurnt: ss(mart + .3, mart + 1.2, t) * .6 };
  };
  SC.s3 = (p, t) => {
    const a = L(8).t0, c = L(10).t0, de = L(11).at('De');
    const flame = pk(t, [[a - .2, 'proud'], [a + .6, 'big', 'io'], [c - .4, { ...POSE.big, h: 24, w: 7.8 }], [c + .4, { ...POSE.big, h: 26, w: 7.6, curl: .2 }, 'io'], [de - .2, { ...POSE.big, h: 26 }], [de + .1, 'proud', 'out']]);
    const vision = { draw: ss(a + .3, L(9).t1, t), fill: ss(L(9).t1 - .3, c + 3.2, t), fade: ss(de - .02, de + .02, t) };
    return { cam: close(), still: true, match: S.matchPose({ burnt: .65, char: .2 }), flame, t, vision, strandBurnt: .6 };
  };
  SC.s4 = (p, t) => {
    const a = L(11).t0, k = keys(t, [[a + .7, 0], [L(12).t0 + .2, .3, 'io'], [L(12).t1 + .2, .4, 'lin'], [L(14).t0 - .2, 1, 'io']]); // one move, slower while the flowers smile
    const flame = pk(t, [[a, 'proud'], [a + 1.5, { ...POSE.proud, h: 19 }], [L(13).t0, { ...POSE.proud, h: 18, curl: .55 }], [L(15).t0, { ...POSE.proud, h: 16, curl: .7 }]]);
    return { cam: S.camAt(k), still: k <= 0 || k >= 1, match: S.matchPose({ burnt: .75, char: .28 }), flame, t, strandBurnt: .6 };
  };
  SC.s5 = (p, t) => {
    const a = L(15).t0, b = L(16).t0, c = L(17).t0, d = L(18).t0;
    const flame = pk(t, [[a - .6, { ...POSE.proud, h: 16, curl: .7 }], [a + .9, 'tired', 'io'], [a + 1.4, 'tired'],
      // the old tiptoe again, but it only gets halfway: hold there a moment
      [a + 1.75, { ...POSE.tired, h: 10.5, w: 7.8 }, 'io'], [a + 2.35, 'half', 'out'], [b + .1, { ...POSE.half, h: 14.8 }], [b + .6, { ...POSE.half, h: 12, w: 6.4, tip: .3, curl: .8 }, 'io'],
      [L(16).t1 - 1.0, { ...POSE.seated, h: 7.5, w: 8 }, 'io'], [L(16).t1 - .3, 'seated', 'settle'],
      // two last flare-ups: the first still has its swagger, the second is hardly more than light on the moss
      [c + .05, 'seated'], [c + .3, 'flare', 'out'], [c + .55, { ...POSE.flare, h: 11.8, curl: .55 }], [c + 1.05, { ...POSE.seated, h: 5, w: 7.6, heat: .45 }, 'io'],
      [L(17).at('egy-kettőt') + .25, { ...POSE.seated, h: 4.4, w: 6.6, heat: .4 }], [L(17).at('egy-kettőt') + .4, 'flicker', 'out'], [L(17).at('egy-kettőt') + .7, { ...POSE.seated, h: 3.2, w: 5.4, heat: .3 }, 'io'],
      [d + .2, { ...POSE.spark, h: 2.4, w: 3.6 }, 'io'], [d + .9, { ...POSE.spark, h: 1.2, w: 2.6, heat: .2 }, 'io'], [d + 1.2, 'out', 'in']]);
    const e2 = L(17).at('egy-kettőt'), rimBoost = .55 * ss(e2 + .25, e2 + .45, t) * (1 - ss(e2 + .5, e2 + .95, t));
    const dead = d + 1.2, ember = t < dead ? .6 + .4 * clamp(flame.heat) : max(0, .6 * (1 - (t - dead) / 1.3));
    return { cam: close(), still: true, match: S.matchPose({ burnt: lerp(.8, 1, ss(a, dead, t)), char: lerp(.32, .55, ss(a, dead, t)), ember }), flame, t, rimBoost, strandBurnt: .6, smoke: t > dead ? clamp((t - dead) / 3) : 0 };
  };
  SC.s6 = (p, t) => {
    const cj = L(19).at('csak én'), arrive = ease.out(ss(cj, cj + 1.5, t)), cam = close(), q = cam.P(2.4, 9.6, -1.2);
    const hand = t > cj - .05 ? { mode: 'reach', x: q[0] + lerp(820, 0, arrive), y: q[1] + lerp(-1100, 0, arrive), k: 1.75, open: .3 * (1 - arrive), rot: lerp(.1, 0, arrive) } : null;
    const dead = L(18).t0 + 1.2; // the same moment s5 lets the flame go: ember and smoke carry on across the cut
    return { cam, still: true, match: S.matchPose({ burnt: 1, char: .55, ember: max(0, .6 * (1 - (t - dead) / 1.3)) }), flame: null, t, hand, strandBurnt: .6, smoke: t > dead ? clamp((t - dead) / 3) : 0 };
  };
  S.SC = SC;

  /* ------------------------------------------------------------- frames */
  let E = null;
  S.init = function (canvas, o = {}) { E = o.stub ? B.stub(canvas, { w: S.W, h: S.H }) : B.engine.create(canvas, Object.assign({ w: S.W, h: S.H, fps: S.FPS, steady: true }, o)); S.E = E; return E; };
  S.shotAt = t => { const sh = S.SHOTS(); let k = 0; for (let i = 0; i < sh.length; i++) if (t >= sh[i][1]) k = i; return sh[k]; };
  // draw frame n (24 per second). Returns the shot id.
  // the title card: the poet's name, then the title, written by the same pencil hand. The accent over the á of Láng is a little flame.
  const ACC = { 'Tóth Árpád': [[1, 'acute'], [4, 'acuteCap'], [7, 'acute']], 'Láng': [[1, 'flame']] };
  function writeAccented(p, text, o) {
    const H = B.hand, plain = text.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), Lo = H.layout(plain, o), k = o.k ?? 1, sz = o.size;
    H.write(p, plain, o);
    for (const [ci, kind] of ACC[text] || []) {
      const st = Lo.strokes.filter(q => q.ch === ci); if (!st.length) continue; const done = Math.max(...st.map(q => q.at + q.len)); if (k * Lo.total < done) continue;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9; for (const q of st) for (const v of q.pts) { x0 = min(x0, v[0]); x1 = max(x1, v[0]); y0 = min(y0, v[1]); }
      const cx = (x0 + x1) / 2 + sz * .06, top = y0 - sz * (kind === 'acuteCap' ? .16 : .22);
      if (kind === 'flame') { const h = sz * .5; p.mass([[cx - sz * .1, top], [cx - sz * .02, top - h * .55], [cx + sz * .14, top - h], [cx + sz * .12, top - h * .45], [cx + sz * .08, top + sz * .02]], { color: C.honey, dir: -1.2, size: .45, len: .5 }); p.line([[cx - sz * .08, top, .6], [cx + sz * .02, top - h * .55, 1], [cx + sz * .14, top - h, .3]], { color: C.edge, w: sz * .035, press: .7, taper: [.1, .6], medium: 'crayon' }); }
      else p.line([[cx - sz * .08, top, .7], [cx + sz * .1, top - sz * .3, .9]], { color: o.color, w: o.w || 1.9 + sz * .044, press: 1.1, taper: [.1, .4], medium: 'graphite' });
    }
  }
  S.drawTitle = function (p, t) {
    p.paper(C.paper);
    p.layer('title-air', { depth: .1, every: 6 }); p.shade(S.lump(540, 900, 520, 420, 380, 3, .1, 16), { color: C.glow, alpha: .12 * ss(1.6, 3.2, t), soft: 160, mode: 'screen' });
    p.layer('title', { depth: 1, every: 2 });
    writeAccented(p, 'Tóth Árpád', { x: 540, y: 800, size: 66, align: 'center', seed: 3, k: ss(.55, 1.7, t), color: C.ink });
    writeAccented(p, 'Láng', { x: 540, y: 1100, size: 205, align: 'center', seed: 7, k: ss(2.7, 3.25, t), color: mixc(C.ink, '#2e2620', .5), w: 8 });
  };
  S.renderFrame = function (n) {
    const ta = n / S.FPS, T = S.START + .3, tr = .8, ft = ta - S.START;
    const film = tf => p => { const t = max(0, tf), sh = S.shotAt(t), st = SC[sh[0]](p, t); place(p, st); };
    if (ta < T - tr * .4) { E.draw(p => S.drawTitle(p, ta), { n, id: 'title' }); return 'title'; }
    if (ta < T + tr * .6) { E.over(p => S.drawTitle(p, ta), film(ft), clamp((ta - (T - tr * .4)) / tr), { n, kind: 'paint', dir: -.5, idA: 'title', idB: 's1' }); return 'title>s1'; }
    const sh = S.shotAt(ft); E.draw(film(ft), { n, id: sh[0] }); return sh[0];
  };
  S.renderAt = t => S.renderFrame(Math.round(t * S.FPS));
  S.frames = () => Math.round(S.END * S.FPS);
})();
