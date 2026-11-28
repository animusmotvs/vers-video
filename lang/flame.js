// flame.js - LÁNG: the little dwarf, a real flame. No face, no limbs: its character is its weight, its shape and its timing.
//
// A pose is a handful of numbers (mm unless noted):
//   h     height from the root to the tip
//   w     width at the root (the widest part, a little above the head)
//   lean  rad, the whole body tips (+ right)
//   tip   rad, extra turn of the upper half. Animate it late (follow-through): the tip arrives after the body
//   curl  rad, bend that grows toward the tip: the "pointed cap" (+ curls right)
//   sit   0..1 the root spreads over the match head and the belly drops (tired)
//   heat  0..1 how much it glows (colour, halo, light on the moss)
// Secondary life (small, never the main motion): flick 0..1 adds a fine deterministic flutter keyed to t.
// The root is always fixed to the match head: draw(p, root, s, pose, t) with root = [x,y] sheet px of the head top, s = px per mm.
window.BIDE = window.BIDE || {};
(function () {
  const B = window.BIDE, A = B.anim, { clamp, lerp, hash, noise1, mixc, keys } = A;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, PI = Math.PI, hyp = Math.hypot;
  const S = B.LANG = B.LANG || {}, C = () => S.C;

  // named poses: the vocabulary the shots are keyed with
  const POSE = {
    out: { h: 0, w: 0, lean: 0, tip: 0, curl: 0, sit: 0, heat: 0 },
    spark: { h: 3.5, w: 2.6, lean: 0, tip: 0, curl: 0, sit: .2, heat: .5 },
    swept: { h: 10, w: 5, lean: .95, tip: .3, curl: .15, sit: .1, heat: .8 },   // blown back while falling
    crouch: { h: 8.5, w: 7.2, lean: -.12, tip: -.1, curl: .1, sit: .35, heat: .8 },  // the moment after landing
    proud: { h: 21, w: 6.4, lean: -.08, tip: -.1, curl: .55, sit: 0, heat: 1 },     // chest out, cap tipped forward
    tiptoe: { h: 28, w: 4.4, lean: -.02, tip: .02, curl: .2, sit: 0, heat: 1 },      // stretched thin, the tip high
    lookL: { h: 19, w: 6, lean: -.42, tip: -.2, curl: -.18, sit: 0, heat: 1 },
    lookR: { h: 19, w: 6, lean: .44, tip: .22, curl: .3, sit: 0, heat: 1 },
    snap: { h: 18, w: 5.4, lean: .52, tip: .3, curl: .28, sit: 0, heat: 1 },         // lunges at the moss strand
    big: { h: 23, w: 7.4, lean: 0, tip: 0, curl: .3, sit: 0, heat: 1 },
    tired: { h: 12, w: 7.4, lean: .1, tip: .3, curl: .9, sit: .4, heat: .75 },
    half: { h: 14.5, w: 5.4, lean: .02, tip: .08, curl: .35, sit: .15, heat: .8 },  // tries the tiptoe again, gets halfway
    seated: { h: 8, w: 8, lean: 0, tip: .12, curl: .95, sit: 1, heat: .55 },    // the tip bowed, sitting on the head
    flare: { h: 12.5, w: 5.6, lean: -.05, tip: -.05, curl: .42, sit: .3, heat: .85 }, // the last spark of the old pride
    flicker: { h: 4.2, w: 4.6, lean: .3, tip: .4, curl: .8, sit: .9, heat: .4 }
  };
  S.POSE = POSE;
  S.pose = (name, o) => Object.assign({}, POSE[name], o || {});
  S.poseAt = (t, ks) => keys(t, ks.map(k => [k[0], typeof k[1] === 'string' ? POSE[k[1]] : k[1], k[2]]));

  // shape: axis and outline, in sheet px
  S.flameShape = function (root, s, P, t = 0, o = {}) {
    const N = 22, h = P.h * s, w = P.w * s, fl = (o.flick ?? .6) * P.heat;
    if (h < 1.5) return null;
    const sit = P.sit || 0, ax = [], L = [], R = [];
    // the root sits on the head: start a little below its top so the round bottom wraps it
    let x = root[0], y = root[1] + w * (.18 - .06 * sit), a0 = P.lean;
    const step = h / N;
    for (let i = 0; i <= N; i++) {
      const u = i / N, wob = fl * (noise1(t * 6.3 + u * 2.2, 3) * .14 + noise1(t * 11.7 - u * 3, 9) * .06) * Math.pow(u, 1.3);
      const a = a0 + (P.tip || 0) * Math.pow(u, 1.5) + (P.curl || 0) * Math.pow(u, 2.6) + wob;
      if (i) { x += sin(a) * step; y -= cos(a) * step; }
      // width: round bottom, widest around 25%, then a long taper (a sitting flame is a bun: wide low, short top)
      const pk = lerp(.27, .42, sit), g = u < pk ? Math.sqrt(max(0, 1 - Math.pow(1 - u / pk, 2))) : Math.pow((1 - u) / (1 - pk), lerp(1.25, .9, sit));
      const breathe = 1 + fl * .05 * noise1(t * 4.1 + u * 4, 5);
      const r = w * .5 * g * breathe * (1 + sit * .25 * (1 - u));
      ax.push([x, y, a, u, r]);
    }
    for (const q of ax) { const nx = cos(q[2]), ny = sin(q[2]); L.push([q[0] - nx * q[4], q[1] - ny * q[4]]); R.push([q[0] + nx * q[4], q[1] + ny * q[4]]); }
    const outline = L.concat(R.slice().reverse());
    return { ax, L, R, outline, tip: ax[N], h, w, centre: ax[Math.round(N * .35)] };
  };

  // draw the flame. o.halo (default true), o.layer name, o.every
  S.drawFlame = function (p, root, s, P, t, o = {}) {
    const c = C(), F = S.flameShape(root, s, P, t, o); if (!F) return null; const heat = P.heat, lw = clamp(s * .14, 1.3, 4.4);
    if (o.halo !== false) {
      const cx = F.centre[0], cy = F.centre[1] - F.h * .12, R0 = (F.h * .75 + F.w * 1.5) * (.7 + .3 * heat);
      p.air({ rad: [cx, cy, R0], stops: [[0, 'rgba(247,196,92,1)'], [.35, 'rgba(246,200,110,.55)'], [1, 'rgba(246,205,120,0)']], alpha: .5 * heat, mode: 'screen' });
    }
    p.layer(o.layer || 'flame', { depth: 1, every: o.every || 2 });
    const dir = -PI / 2 + P.lean + (P.tip || 0) * .5;
    const body = mixc(mixc(c.honey, '#f7cd5c', .45), c.paper, .05 * (1 - heat)), root2 = mixc(c.gold, c.goldDeep, P.sit * .5);
    // body: solid honey, deepening to gold at the root
    p.mass(F.outline, { color: { lin: [F.ax[0][0], F.ax[0][1], F.tip[0], F.tip[1]], stops: [[0, root2], [.3, body], [.85, mixc(body, c.strawLt, .25)], [1, mixc(body, c.paper, .3)]] }, dir, size: .5, len: .55, vary: .22 });
    // the root: a solid golden knot over the head
    const n0 = 0, n1 = Math.round(F.ax.length * lerp(.3, .5, P.sit)); const rootSh = F.L.slice(n0, n1 + 1).concat(F.R.slice(n0, n1 + 1).reverse());
    p.mass(rootSh, { color: root2, alpha: .9, dir, size: .45, len: .45, vary: .2, soft: max(1, F.w * .06) });
    // the heart: paper showing through (a kneaded-eraser lift), long and narrow
    if (F.h > 14) { const i0 = Math.round(F.ax.length * lerp(.2, .32, P.sit)), i1 = Math.round(F.ax.length * .84); const core = []; for (let i = i0; i <= i1; i++) { const q = F.ax[i], u = (i - i0) / (i1 - i0), r = q[4] * .66 * Math.sin(PI * Math.pow(u, .75)), nx = cos(q[2]), ny = sin(q[2]); core.push([q[0] - nx * r, q[1] - ny * r]); } for (let i = i1; i >= i0; i--) { const q = F.ax[i], u = (i - i0) / (i1 - i0), r = q[4] * .66 * Math.sin(PI * Math.pow(u, .75)), nx = cos(q[2]), ny = sin(q[2]); core.push([q[0] + nx * r, q[1] + ny * r]); } p.lift(core, { amount: .92 * heat, soft: max(1.5, F.w * .05) }); }
    // the edge: a few ragged orange pencil strokes, broken, never closed. They re-draw with the boil.
    if (F.h > 12) {
      const N = F.ax.length - 1, seg = (side, a, b, k) => { const src = side < 0 ? F.L : F.R, pts = []; for (let i = a; i <= b; i++) { const q = src[i], j = (p.rnd(i, k, side) - .5) * lw * .9; pts.push([q[0] + j, q[1] + j * .5, .5 + .5 * sin(PI * (i - a) / max(1, b - a))]); } if (pts.length > 1) p.line(pts, { color: c.edge, w: lw * 1.05, press: .72, taper: [.25, .45], wobble: 1.1, medium: 'crayon' }); };
      const cuts = side => { const r = k => p.rnd(k, side, 5); const a = Math.round(N * (.12 + .1 * r(1))), b = Math.round(N * (.42 + .1 * r(2))), c2 = Math.round(N * (.5 + .08 * r(3))), d = Math.round(N * (.9 + .08 * r(4))); return [[a, b], [c2, d]]; };
      for (const side of [-1, 1]) for (const [a, b] of cuts(side)) if (p.rnd(a, b, side) < .86) seg(side, a, b, a * 7 + b);
      // a flick of the edge line past the tip, toward where the cap points
      const tp = F.tip, pr = F.ax[N - 3]; p.line([[pr[0], pr[1], .3], [tp[0], tp[1], .8], [tp[0] + (tp[0] - pr[0]) * .7, tp[1] + (tp[1] - pr[1]) * .7, .2]], { color: c.edge, w: lw * .8, press: .6, taper: [.2, .6], wobble: .8, medium: 'crayon' });
    } else if (F.h > 3) {
      p.line(F.outline.filter((_, i) => i % 3 === 0).map(q => [q[0], q[1], .6]), { color: c.edge, w: lw * .7, press: .5, taper: [.3, .3], wobble: .8, medium: 'crayon' });
    }
    return F;
  };
})();
