'use strict';
/* Qui dibuixa Magic? JavaScript sense dependències. Dades: window.DATA (data/data.js) */
(() => {
const { artists: A, yearly: Y, stats: S } = window.DATA;
const $ = s => document.querySelector(s);
const css = getComputedStyle(document.documentElement);
const C = Object.fromEntries(['ink','raise','line','text','soft','w','m','u','o'].map(k => [k, css.getPropertyValue('--' + k).trim()]));
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
const fmt = (v, d = 1) => v == null ? '–' : v.toLocaleString('ca-ES', { maximumFractionDigits: d, useGrouping: 'always' });
const pc = (v, d = 1) => fmt(v, d) + '\u00a0%';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const G = { w: 'Dona', m: 'Home', u: 'Gènere desconegut', o: 'Empresa o col·lectiu' };
const hollow = d => d.s === 0; // gènere inferit pel nom: punt buit
A.forEach((d, i) => { d.i = i; });

/* ---------- Xifres del text, sempre llegides de les dades ---------- */
S.wavePct = pc(100 * S.debut.wave.w / S.debut.wave.t, 0);
S.latePct = pc(100 * S.debut.late.w / S.debut.late.t, 0);
S.waveDoc = pc(100 * S.debut.wave.dw / S.debut.wave.dt, 0);
S.docN = S.w.doc.n + S.m.doc.n; S.infN = S.w.inf.n + S.m.inf.n;
S.dp = Object.fromEntries(Y.map(d => [d.y, d.dp]));
document.querySelectorAll('[data-v]').forEach(el => {
  const v = el.dataset.v.split('.').reduce((o, k) => o[k], S);
  el.textContent = typeof v === 'string' ? v : el.dataset.u ? pc(v) : fmt(v, 2);
});

/* ---------- Llenç ---------- */
function fit(canvas) {
  const b = canvas.getBoundingClientRect(), r = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(b.width * r); canvas.height = Math.round(b.height * r);
  const x = canvas.getContext('2d'); x.setTransform(r, 0, 0, r, 0, 0);
  return { x, W: b.width, H: b.height };
}
function label(x, t, px, py, o = {}) {
  x.font = `${o.w || 400} ${o.s || 14}px ${FONT}`; x.fillStyle = o.c || C.soft;
  x.textAlign = o.a || 'left'; x.textBaseline = o.b || 'alphabetic'; x.fillText(t, px, py);
}
function rule(x, x1, y1, x2, y2, c = C.line, w = 1, dash = []) {
  x.beginPath(); x.setLineDash(dash); x.moveTo(x1, y1); x.lineTo(x2, y2);
  x.strokeStyle = c; x.lineWidth = w; x.stroke(); x.setLineDash([]);
}
/* Rètol amb la mostra de color al costat: el text no porta mai el color de la sèrie */
function key(x, g, t, px, py, o = {}) {
  x.font = `${o.w || 600} ${o.s || 15}px ${FONT}`;
  const w = x.measureText(t).width + 16, l = o.a === 'center' ? px - w / 2 : px;
  x.fillStyle = C[g]; x.beginPath(); x.arc(l + 5, py - 5, 5, 0, 7); x.fill();
  label(x, t, l + 16, py, { w: o.w || 600, s: o.s || 15, c: C.text });
}

/* ---------- Disposicions dels punts ---------- */
const spiral = (ids, cx, cy, s, out) => ids.forEach((d, i) => {
  const r = s * Math.sqrt(i + .5), a = i * 2.399963;
  out[d.i] = { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
});
/* Eixam: cada punt es desplaça en vertical fins que no en toca cap altre */
function swarm(ids, xOf, cy, half, r, out) {
  const P = ids.map(d => ({ d, x: xOf(d), y: 0 })).sort((a, b) => a.x - b.x || a.d.i - b.d.i);
  let max = 0;
  P.forEach((p, i) => {
    const near = [];
    for (let j = i - 1; j >= 0 && p.x - P[j].x < 2 * r; j--) near.push(P[j]);
    for (let k = 0; ; k++) {
      const y = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * r * .5;
      if (near.every(q => (q.x - p.x) ** 2 + (q.y - y) ** 2 >= 4 * r * r * .98)) { p.y = y; break; }
    }
    max = Math.max(max, Math.abs(p.y));
  });
  const k = max > half ? half / max : 1;
  P.forEach(p => { out[p.d.i] = { x: p.x, y: cy + p.y * k }; });
}
const by = g => A.filter(d => d.g === g);
const W_ = by('w'), M_ = by('m'), U_ = by('u'), O_ = by('o');
/* Punt ple = font explícita; punt buit = inferit pel nom */
function dot(x, px, py, r, col, h) {
  x.beginPath();
  if (h) { const w = Math.max(.9, r * .42); x.arc(px, py, r - w / 2, 0, 7); x.strokeStyle = col; x.lineWidth = w; x.stroke(); }
  else { x.arc(px, py, r, 0, 7); x.fillStyle = col; x.fill(); }
}

function debutLayout(W, H, alpha) {
  const L = 14, R = 14, top = 74, bot = 40, bw = (W - L - R) / 34, cols = {};
  A.forEach(d => (cols[d.f] ||= []).push(d));
  const max = Math.max(...Object.values(cols).map(c => c.length));
  let best = { d: 0, k: 1 };
  for (let k = 1; k < 10; k++) {
    const d = Math.min(bw * .86 / k, (H - top - bot) / Math.ceil(max / k));
    if (d > best.d) best = { d, k };
  }
  const rank = { w: 0, m: 1, u: 2, o: 3 }, out = [], base = H - bot, X = y => L + bw * (y - 1993 + .5);
  Object.values(cols).forEach(c => c.sort((a, b) => rank[a.g] - rank[b.g] || (b.s ?? 0) - (a.s ?? 0)).forEach((d, i) => {
    out[d.i] = { x: X(d.f) + (i % best.k - (best.k - 1) / 2) * best.d, y: base - 4 - (Math.floor(i / best.k) + .5) * best.d, a: alpha ? alpha(d) : 1 };
  }));
  return { out, r: Math.max(1.4, best.d * .42), X, base, bw, d: best.d, k: best.k, cols };
}
function yearAxis(x, W, X, base) {
  rule(x, 14, base, W - 14, base);
  (W < 520 ? [1995, 2005, 2015, 2025] : [1993, 2000, 2005, 2010, 2015, 2020, 2026]).forEach(y => label(x, y, X(y), base + 22, { a: 'center' }));
}
function bracket(x, L, y1, y2, t1, t2, W) {
  const a = L.X(y1) - L.bw / 2, b = L.X(y2) + L.bw / 2;
  const top = Math.max(60, L.base - Math.max(...[...Array(y2 - y1 + 1)].map((_, i) => Math.ceil((L.cols[y1 + i] || []).length / L.k))) * L.d - 22);
  rule(x, a, top, b, top, C.text, 1.5);
  x.font = `600 16px ${FONT}`;
  const hw = Math.max(x.measureText(t1).width, 150) / 2, c = clamp((a + b) / 2, hw + 8, W - hw - 8);
  label(x, t1, c, top - 28, { a: 'center', w: 600, s: 16, c: C.text });
  label(x, t2, c, top - 9, { a: 'center' });
}
function rowsSwarm(W, H, xOf, ids = g => by(g)) {
  const out = [], r = clamp(W / 200, 2, 3.8), S0 = H - 62 - 34, free = S0 - 3 * 30, rows = {};
  let y = 34;
  [['w', .25], ['m', .55], ['u', .2]].forEach(([g, k]) => {
    const h = free * k; rows[g] = { top: y, c: y + 30 + h / 2, h }; swarm(ids(g), xOf, rows[g].c, h / 2 - r - 2, r, out); y += 30 + h;
  });
  return { out, r, rows };
}
function medianMark(x, px, y1, y2, t, W) {
  rule(x, px, y1, px, y2, C.ink, 5); rule(x, px, y1, px, y2, C.text, 2);
  const right = px > W * .72;
  label(x, t, px + (right ? -8 : 8), y1 + 5, { a: right ? 'right' : 'left', w: 600, c: C.text });
}

const scenes = {
  all: {
    alt: () => `${S.total} punts agrupats, un per artista.`,
    layout(W, H) { const out = []; spiral(A, W / 2, H / 2, Math.min(W, H) * .455 / Math.sqrt(A.length), out); out.forEach(p => { p.c = C.soft; }); return { out, r: Math.min(W, H) * .455 / Math.sqrt(A.length) * .72 }; },
    draw() {}
  },
  gender: {
    alt: () => `Tres grups: ${S.n.m} homes, ${S.n.w} dones, ${S.n.u} de gènere desconegut i ${S.n.o} col·lectius.`,
    layout(W, H) {
      const s = Math.min(W * .92 / 51, (H - 110) / 78), out = [], r1 = s * Math.sqrt(M_.length), r2 = s * Math.sqrt(W_.length), r3 = s * Math.sqrt(U_.length), r4 = s * Math.sqrt(O_.length);
      const y1 = 44 + r1, y2 = y1 + r1 + 44 + r2, off = Math.min(Math.max(r1 * .8, 110), W / 2 - 62), mid = W / 2 + off * .06;
      spiral(M_, W / 2, y1, s, out); spiral(W_, W / 2 - off, y2, s, out); spiral(U_, mid, y2, s, out); spiral(O_, W / 2 + off, y2, s, out);
      return { out, r: s * .72, y1, y2, r1, r2, off, mid };
    },
    draw(x, W, H, L) {
      key(x, 'm', `${fmt(S.n.m)} homes`, W / 2, L.y1 - L.r1 - 14, { a: 'center' });
      key(x, 'w', `${S.n.w} dones`, W / 2 - L.off, L.y2 - L.r2 - 12, { a: 'center' });
      key(x, 'u', W < 480 ? `${S.n.u} desc.` : `${S.n.u} desconeguts`, L.mid, L.y2 - L.r2 - 12, { a: 'center' });
      key(x, 'o', `${S.n.o} col·lect.`, W / 2 + L.off, L.y2 - L.r2 - 12, { a: 'center' });
    }
  },
  source: {
    alt: () => `Amb font explícita: ${S.w.doc.n} dones i ${S.m.doc.n} homes. Inferits pel nom: ${S.w.inf.n} dones i ${S.m.inf.n} homes. Desconeguts: ${S.n.u}.`,
    layout(W, H) {
      const s = Math.min(W * .9 / 66, (H - 172) / 88), out = [], xm = W * .66, xw = W * .2;
      const pick = (g, v) => A.filter(d => d.g === g && d.s === v), R = n => s * Math.sqrt(n);
      const r1 = R(S.m.doc.n), r2 = R(S.m.inf.n), r3 = R(U_.length), pad = Math.max(0, (H - 172 - 2 * (r1 + r2 + r3)) / 3);
      const y1 = 50 + r1, y2 = y1 + r1 + pad + 46 + r2, y3 = y2 + r2 + pad + 40 + r3;
      spiral(pick('w', 1), xw, y1, s, out); spiral(pick('m', 1), xm, y1, s, out);
      spiral(pick('w', 0), xw, y2, s, out); spiral(pick('m', 0), xm, y2, s, out); spiral(U_, xm, y3, s, out);
      return { out, s, r: s * .74, y1, y2, y3, r1, r2, r3, xw, xm };
    },
    draw(x, W, H, L) {
      const T = (y, t) => label(x, t, 16, y, { w: 600, s: 15, c: C.text }), N = (n, px, y, r) => label(x, n, px, y + r + 18, { a: 'center' });
      T(L.y1 - L.r1 - 18, 'Amb font explícita'); T(L.y2 - L.r2 - 14, 'Inferit pel nom'); T(L.y3 - L.r3 - 8, 'Desconegut');
      [['w', L.xw], ['m', L.xm]].forEach(([g, px]) => {
        const e = g === 'w' ? ' dones' : ' homes', q = L.s;
        N(S[g].doc.n + e, px, L.y1, q * Math.sqrt(S[g].doc.n)); N(S[g].inf.n + e, px, L.y2, q * Math.sqrt(S[g].inf.n));
      });
      label(x, S.n.u, L.xm + L.r3 + 10, L.y3 + 5);
    }
  },
  debut: {
    alt: () => 'Punts apilats per any de debut, de 1993 a 2026. Hi ha molts més debuts a partir del 2020.',
    layout: (W, H) => debutLayout(W, H),
    draw(x, W, H, L) {
      yearAxis(x, W, L.X, L.base);
      [['w', 'Dones', 16], ['m', 'Homes', 88], ['u', 'Desconegut', 164], ['o', 'Col·lectiu', 272]].forEach(([g, t, px]) => key(x, g, t, px, 30, { s: 14 }));
      label(x, 'Artistes per any de debut', 16, 54);
    }
  },
  gap: {
    alt: () => `Destacats els debuts de 2000 a 2007: ${S.debut.gap.w} dona de ${S.debut.gap.t}.`,
    layout: (W, H) => debutLayout(W, H, d => d.f >= 2000 && d.f <= 2007 ? 1 : .13),
    draw(x, W, H, L) { yearAxis(x, W, L.X, L.base); bracket(x, L, 2000, 2007, `${S.debut.gap.w} dona de ${S.debut.gap.t}`, '2000–2007', W); }
  },
  wave: {
    alt: () => `Destacats els debuts de 2020 a 2022: ${S.debut.wave.w} dones de ${S.debut.wave.t}.`,
    layout: (W, H) => debutLayout(W, H, d => d.f >= 2020 && d.f <= 2022 ? 1 : .13),
    draw(x, W, H, L) { yearAxis(x, W, L.X, L.base); bracket(x, L, 2020, 2022, `${S.debut.wave.w} dones de ${S.debut.wave.t}`, '2020–2022', W); }
  },
  share: {
    alt: () => 'Línia del percentatge de dones: 27,5 % dels artistes el 1994, 4,1 % el 2002 i al voltant del 20 % des del 2021.',
    layout(W, H) {
      const D = debutLayout(W, H, () => 0), top = 90, base = H - 40;
      return { ...D, base, top, X: y => 44 + (W - 70) * (y - 1993) / 33, Yv: v => base - (base - top) * v / 30 };
    },
    draw(x, W, H, L, hov) {
      [0, 10, 20, 30].forEach(v => { rule(x, 44, L.Yv(v), W - 14, L.Yv(v)); label(x, v + (v === 30 ? ' %' : ''), 36, L.Yv(v) + 5, { a: 'right' }); });
      (W < 520 ? [1995, 2005, 2015, 2025] : [1993, 2000, 2005, 2010, 2015, 2020, 2026]).forEach(y => label(x, y, L.X(y), L.base + 22, { a: 'center' }));
      const path = (k, c, w) => { x.beginPath(); Y.forEach((d, i) => x[i ? 'lineTo' : 'moveTo'](L.X(d.y), L.Yv(d[k]))); x.strokeStyle = c; x.lineWidth = w; x.lineJoin = 'round'; x.stroke(); };
      path('ip', C.soft, 1.75); path('p', C.w, 3.5);
      rule(x, 16, 26, 36, 26, C.w, 3.5); label(x, 'Dones entre els artistes actius', 44, 31, { c: C.text, w: 600 });
      rule(x, 16, 50, 36, 50, C.soft, 1.75); label(x, 'Il·lustracions fetes per dones', 44, 55);
      [[1994, 1], [2002, 1], [2021, 1], [2026, 1]].forEach(([y]) => {
        const d = Y[y - 1993], px = L.X(y), py = L.Yv(d.p);
        x.beginPath(); x.arc(px, py, 6.5, 0, 7); x.fillStyle = C.ink; x.fill(); x.beginPath(); x.arc(px, py, 4.5, 0, 7); x.fillStyle = C.w; x.fill();
        if (y !== 2026) label(x, pc(d.p), y === 1994 ? px + 12 : px, y === 2002 ? py + 24 : y === 1994 ? py + 5 : py - 14, { a: y === 1994 ? 'left' : 'center', w: 600, c: C.text });
      });
      if (hov) rule(x, L.X(hov.y), L.top, L.X(hov.y), L.base, C.soft);
    },
    hover(mx, my, W, H, L) {
      const d = Y[clamp(Math.round((mx - 44) / (W - 70) * 33), 0, 33)];
      return { y: d.y, html: `<b>${d.y}</b>Artistes: ${pc(d.p)} (${d.w} de ${d.w + d.m})<br>Només amb font: ${pc(d.dp)} (${d.dw} de ${d.dw + d.dm})<br>Gènere desconegut: ${d.u}<br>Il·lustracions: ${pc(d.ip)}`, px: L.X(d.y), py: L.Yv(d.p) };
    }
  },
  rarity: {
    alt: () => `Part de rares i mítiques per artista. Mediana: dones ${pc(S.w.rm)}, homes ${pc(S.m.rm)}, desconeguts ${pc(S.u.rm)}.`,
    layout(W, H) { const X = v => 20 + (W - 40) * v; return { ...rowsSwarm(W, H, d => X(d.rm)), X }; },
    draw(x, W, H, L) { twoRows(x, W, H, L, [0, .25, .5, .75, 1].map(v => [v, v * 100 + ' %']), 'Part de cartes rares i mítiques'); }
  },
  cohort: {
    alt: () => 'Rares i mítiques per dècada de debut. Dins de cada dècada, les medianes de dones i homes són pròximes.',
    layout(W, H) {
      const X = v => 20 + (W - 40) * v, out = [], h = (H - 120) / 4, r = clamp(W / 230, 1.8, 3.3);
      [1990, 2000, 2010, 2020].forEach((d, i) => swarm(A.filter(a => a.g !== 'o' && a.f >= d && a.f < d + 10), a => X(a.rm), 58 + h * (i + .62), h * .24, r, out));
      out.forEach((p, i) => { if (p) p.a = A[i].g === 'w' ? .9 : .5; });
      return { out, r, X, h };
    },
    draw(x, W, H, L) {
      label(x, 'Medianes', 16, 28); [['w', 'Dones', 88], ['m', 'Homes', 162], ['u', 'Desconegut', 238]].forEach(([g, t, px]) => key(x, g, t, px, 28, { s: 14 }));
      [0, .25, .5, .75, 1].forEach(v => label(x, v * 100 + ' %', clamp(L.X(v), 24, W - 28), H - 38, { a: 'center' }));
      label(x, 'Part de cartes rares i mítiques', W / 2, H - 14, { a: 'center' });
      [1990, 2000, 2010, 2020].forEach((d, i) => {
        const y = 58 + L.h * i, w = S.w.decades[d], m = S.m.decades[d], u = S.u.decades[d], c = y + L.h * .62;
        rule(x, 14, y + 1, W - 14, y + 1);
        label(x, `Debut ${d}–${d === 2020 ? 2026 : d + 9}`, 16, y + 21, { w: 600, c: C.text });
        label(x, w.n < 5 ? `només ${w.n} dones` : `${pc(w.rm)} i ${pc(m.rm)}`, W - 16, y + 21, { a: 'right' });
        [[u, C.u], [m, C.m], [w, C.w]].forEach(([s, col]) => { if (s.n < 3) return; rule(x, L.X(s.rm / 100), c - L.h * .27, L.X(s.rm / 100), c + L.h * .27, C.ink, 7); rule(x, L.X(s.rm / 100), c - L.h * .27, L.X(s.rm / 100), c + L.h * .27, col, 3.5); });
      });
    }
  },
  price: {
    alt: () => `Prima de preu per artista. Mediana: dones ${fmt(S.w.pp, 2)}, homes ${fmt(S.m.pp, 2)}, desconeguts ${fmt(S.u.pp, 2)}.`,
    layout(W, H) {
      const X = v => 20 + (W - 40) * Math.log2(v / .2) / Math.log2(120), L = rowsSwarm(W, H, d => X(d.pp), g => by(g).filter(d => d.pp != null));
      return { ...L, X };
    },
    draw(x, W, H, L) { twoRows(x, W, H, L, [.25, .5, 1, 2, 4, 8, 16].map(v => [v, '×' + fmt(v, 2)]), 'Preu respecte del que és habitual (escala logarítmica)'); }
  },
  retention: {
    alt: () => `Continuïtat a cinc anys: ${pc(S.w.ret)} de les dones, ${pc(S.m.ret)} dels homes i ${pc(S.u.ret)} dels de gènere desconegut.`,
    layout(W, H) {
      const cols = 45, sp = (W - 32) / (cols + 1), out = [], rows = Object.fromEntries(['w', 'm', 'u'].map(g => [g, Math.max(1, Math.round(S[g].kn / cols))])), all = rows.w + rows.m + rows.u;
      const st = Math.min(sp, (H - 260) / all), tot = all * st + 214, y0 = Math.max(40, (H - tot) / 2);
      const top = { w: y0 + 40 }; top.m = top.w + rows.w * st + 70; top.u = top.m + rows.m * st + 70;
      ['w', 'm', 'u'].forEach(g => by(g).filter(d => d.k != null).sort((a, b) => b.k - a.k || (b.s ?? 0) - (a.s ?? 0) || a.i - b.i).forEach((d, i) => {
        out[d.i] = { x: 16 + (Math.floor(i / rows[g]) + .5) * (W - 32) / Math.ceil(S[g].kn / rows[g]), y: top[g] + (i % rows[g] + .5) * st, a: d.k ? 1 : .25 };
      }));
      return { out, r: Math.min(sp, st) * .38, top, rows, st };
    },
    draw(x, W, H, L) {
      [['w', 'Dones'], ['m', 'Homes'], ['u', 'Desconegut']].forEach(([g, t]) => {
        key(x, g, t, 16, L.top[g] - 16); const p = 16 + (W - 32) * S[g].ret / 100, b = L.top[g] + L.rows[g] * L.st;
        rule(x, p, L.top[g] - 6, p, b + 8, C.text, 2);
        label(x, pc(S[g].ret) + ' encara hi és', p - 6, b + 24, { a: 'right', w: 600, c: C.text });
      });
    }
  }
};
function twoRows(x, W, H, L, ticks, title) {
  const base = H - 62;
  rule(x, 14, base, W - 14, base);
  ticks.forEach(([v, t]) => { rule(x, L.X(v), 34, L.X(v), base); label(x, t, clamp(L.X(v), 26, W - 28), base + 22, { a: 'center' }); });
  label(x, title, W / 2, H - 14, { a: 'center' });
}
function rowsTop(x, W, L, val, text) {
  [['w', 'Dones'], ['m', 'Homes'], ['u', 'Desconegut']].forEach(([g, t]) => {
    const R = L.rows[g]; key(x, g, t, 16, R.top + 19, { s: 14 });
    medianMark(x, L.X(val(S[g])), R.top + 14, R.top + 28 + R.h, 'mediana ' + text(S[g]), W);
  });
}
scenes.rarity.over = (x, W, H, L) => rowsTop(x, W, L, s => s.rm / 100, s => pc(s.rm));
scenes.price.over = (x, W, H, L) => rowsTop(x, W, L, s => s.pp, s => '×' + fmt(s.pp, 2));
/* A «cohort» i «retention» les marques van per sobre dels punts */
scenes.cohort.over = scenes.cohort.draw; scenes.cohort.draw = () => {};
scenes.retention.over = scenes.retention.draw; scenes.retention.draw = () => {};

/* ---------- Motor de la història ---------- */
const cv = $('#story'), tip = $('#tip');
let ctx, W = 0, H = 0, cur = 'all', L = null, t0 = 0, from = null, hov = null, raf = 0;
const now = A.map(() => ({ x: 0, y: 0, r: 0, a: 0, c: C.soft }));
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const RGB = Object.fromEntries([C.soft, C.w, C.m, C.u, C.o].map(c => [c, rgb(c)]));
now.forEach(p => { p.c = RGB[C.soft]; });
const target = i => { const p = L.out[i]; return p ? { x: p.x, y: p.y, r: L.r, a: p.a ?? 1, c: RGB[p.c || C[A[i].g]] } : { x: now[i].x, y: now[i].y, r: L.r, a: 0, c: now[i].c }; };
const ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
const DUR = 900, STAG = 350;

function go(name, instant) {
  cur = name; L = scenes[name].layout(W, H); hov = null; tip.hidden = true;
  cv.setAttribute('aria-label', scenes[name].alt());
  from = now.map(p => ({ ...p })); A.forEach((_, i) => { L.out[i] && (L.out[i].t = target(i)); });
  t0 = instant || reduce.matches ? -1e9 : performance.now();
  cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
function frame(ts) {
  const e = ts - t0, done = e >= DUR + STAG;
  now.forEach((p, i) => {
    const k = done ? 1 : ease(clamp((e - STAG * (i / A.length)) / DUR, 0, 1)), q = target(i), f = from[i];
    for (const z of ['x', 'y', 'r', 'a']) p[z] = f[z] + (q[z] - f[z]) * k;
    p.c = f.c.map((v, j) => v + (q.c[j] - v) * k);
  });
  paint(done ? 1 : clamp((e - 400) / 600, 0, 1));
  if (!done) raf = requestAnimationFrame(frame);
}
function paint(o = 1) {
  ctx.clearRect(0, 0, W, H);
  ctx.globalAlpha = o; scenes[cur].draw(ctx, W, H, L, hov);
  now.forEach((p, i) => { if (p.a < .01) return; ctx.globalAlpha = p.a; dot(ctx, p.x, p.y, p.r, `rgb(${p.c.map(Math.round)})`, hollow(A[i]) && cur !== 'all' && cur !== 'gender'); });
  ctx.globalAlpha = o; scenes[cur].over?.(ctx, W, H, L, hov);
  if (hov?.i != null) { const p = now[hov.i]; ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 3.5, 0, 7); ctx.strokeStyle = C.text; ctx.lineWidth = 2; ctx.stroke(); }
  ctx.globalAlpha = 1;
}
const NO_NAME = 'Nom no publicat';
const who = d => !d.a ? NO_NAME : hollow(d) ? d.a + ' (inferit)' : d.a;
const gen = d => G[d.g] + (hollow(d) ? ', inferit pel nom' : d.s ? ', amb font explícita' : '');
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nearest = (P, mx, my, max) => { let b = -1, m = max * max; P.forEach((p, i) => { if (!p || p.a < .2) return; const q = (p.x - mx) ** 2 + (p.y - my) ** 2; if (q < m) { m = q; b = i; } }); return b; };
function showTip(html, px, py) {
  tip.innerHTML = html; tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = clamp(px + 14 + w > W ? px - w - 14 : px + 14, 4, W - w - 4) + 'px'; tip.style.top = clamp(py - h / 2, 4, H - h - 4) + 'px';
}
function move(e) {
  if (!L) return;
  const b = cv.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top;
  const moving = performance.now() - t0 < DUR + STAG;
  if (scenes[cur].hover) { hov = scenes[cur].hover(mx, my, W, H, L); showTip(hov.html, hov.px, hov.py); }
  else {
    const i = nearest(now, mx, my, 16); hov = i < 0 ? null : { i };
    if (hov) { const d = A[i]; showTip(`<b>${esc(who(d))}</b>${gen(d)}<br>${fmt(d.n)} il·lustracions, ${d.f === d.l ? d.f : d.f + '–' + d.l}`, now[i].x, now[i].y); } else tip.hidden = true;
  }
  if (!moving) paint();
}
cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', move);
cv.addEventListener('pointerleave', () => { hov = null; tip.hidden = true; if (performance.now() - t0 >= DUR + STAG) paint(); });

const steps = [...document.querySelectorAll('.step')];
let io;
function observe() {
  io?.disconnect();
  const line = innerWidth <= 860 ? 74 : 52;
  io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    steps.forEach(s => s.classList.toggle('on', s === e.target));
    if (e.target.dataset.scene !== cur) go(e.target.dataset.scene);
  }), { rootMargin: `-${line}% 0px -${99 - line}% 0px` });
  steps.forEach(s => io.observe(s));
}

/* ---------- Dibuixa-ho tu ---------- */
const gs = $('#guess'), mine = Array(34).fill(null); mine[0] = 24;
let shown = false, gW, gH, ky = 1, drag = null;
const gx = i => 44 + (gW - 66) * i / 33, gy = v => gH - 34 - (gH - 58) * v / 50;
function drawGuess() {
  const b = gs.getBoundingClientRect(); gW = b.width; gH = b.height; gs.setAttribute('viewBox', `0 0 ${gW} ${gH}`);
  let s = '';
  [0, 10, 20, 30, 40, 50].forEach(v => { s += `<line x1="44" x2="${gW - 14}" y1="${gy(v)}" y2="${gy(v)}" stroke="${C.line}"/><text x="36" y="${gy(v) + 5}" text-anchor="end">${v}${v === 50 ? ' %' : ''}</text>`; });
  (gW < 520 ? [1995, 2005, 2015, 2025] : [1993, 2000, 2010, 2020, 2026]).forEach(y => { s += `<text x="${gx(y - 1993)}" y="${gH - 10}" text-anchor="middle">${y}</text>`; });
  let pen = false, p = '';
  mine.forEach((v, i) => { if (v == null) { pen = false; return; } p += `${pen ? 'L' : 'M'}${gx(i)} ${gy(v)}`; pen = true; });
  s += `<path d="${p}" fill="none" stroke="${C.text}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (shown) {
    s += `<path class="real" d="${Y.map((d, i) => (i ? 'L' : 'M') + gx(i) + ' ' + gy(d.p)).join('')}" fill="none" stroke="${C.w}" stroke-width="4" stroke-linejoin="round"/>`;
    s += `<line x1="${gx(9)}" x2="${gx(9)}" y1="${gy(Y[9].p) - 6}" y2="${gy(15)}" stroke="${C.soft}"/><text class="val" x="${gx(9) + 7}" y="${gy(15) + 9}">2002: ${pc(Y[9].p)}</text><text class="val" x="${gx(33)}" y="${gy(Y[33].p) - 14}" text-anchor="end">2026: ${pc(Y[33].p)}</text>`;
  } else if (document.activeElement === gs && gs.matches(':focus-visible')) {
    s += `<circle cx="${gx(ky)}" cy="${gy(mine[ky] ?? 24)}" r="7" fill="none" stroke="${C.text}" stroke-width="2"/>`;
  }
  s += `<circle cx="${gx(0)}" cy="${gy(24)}" r="6" fill="${C.w}"/>` + (shown ? '' : `<text class="val" x="${gx(0) + 12}" y="${gy(24) - 10}">1993: 24&#160;%</text>`);
  gs.innerHTML = s;
}
function pen(e) {
  const b = gs.getBoundingClientRect(), i = clamp(Math.round((e.clientX - b.left - 44) / (gW - 66) * 33), 1, 33), v = clamp((gH - 34 - (e.clientY - b.top)) / (gH - 58) * 50, 0, 50);
  const a = drag ?? { i, v }, n = Math.max(1, Math.abs(i - a.i));
  for (let k = 0; k <= n; k++) { const j = Math.round(a.i + (i - a.i) * k / n); if (j) mine[j] = a.v + (v - a.v) * k / n; }
  drag = { i, v }; drawGuess();
}
gs.addEventListener('pointerdown', e => { if (shown) return; gs.setPointerCapture(e.pointerId); drag = null; pen(e); });
gs.addEventListener('pointermove', e => { if (!shown && drag) pen(e); });
['pointerup', 'pointercancel'].forEach(t => gs.addEventListener(t, () => { drag = null; }));
gs.addEventListener('keydown', e => {
  if (shown || !e.key.startsWith('Arrow')) return; e.preventDefault();
  if (e.key === 'ArrowLeft') ky = Math.max(1, ky - 1);
  if (e.key === 'ArrowRight') { ky = Math.min(33, ky + 1); }
  mine[ky] ??= mine[ky - 1] ?? 24;
  if (e.key === 'ArrowUp') mine[ky] = Math.min(50, mine[ky] + 1);
  if (e.key === 'ArrowDown') mine[ky] = Math.max(0, mine[ky] - 1);
  $('#guess-out').textContent = `${1993 + ky}: ${pc(mine[ky], 0)}`; drawGuess();
});
gs.addEventListener('focus', drawGuess); gs.addEventListener('blur', drawGuess);
$('#reveal').onclick = () => {
  shown = true; $('#reveal').hidden = true; $('#redo').hidden = false; $('#redo').focus({ preventScroll: true }); drawGuess();
  const p = gs.querySelector('.real');
  if (!reduce.matches) { const n = p.getTotalLength(); p.animate([{ strokeDasharray: n, strokeDashoffset: n }, { strokeDasharray: n, strokeDashoffset: 0 }], { duration: 1600, easing: 'ease-in-out' }); }
  const D = mine.map((v, i) => v == null || !i ? null : { y: 1993 + i, e: v - Y[i].p }).filter(Boolean);
  if (D.length < 5) { $('#guess-out').textContent = 'Cau fins al 4,1 % el 2002, i no torna a passar del 20 % fins al 2021. Baixa per veure què hi ha al darrere.'; return; }
  const m = D.reduce((s, d) => s + Math.abs(d.e), 0) / D.length, b = D.reduce((a, d) => Math.abs(d.e) > Math.abs(a.e) ? d : a);
  $('#guess-out').textContent = `De mitjana t'has desviat ${fmt(m)} punts. On més, el ${b.y}: ${fmt(Math.abs(b.e))} punts ${b.e > 0 ? 'per sobre' : 'per sota'} de la realitat.`;
};
$('#redo').onclick = () => { shown = false; mine.fill(null, 1); ky = 1; $('#reveal').hidden = false; $('#redo').hidden = true; $('#guess-out').textContent = ''; $('#reveal').focus({ preventScroll: true }); drawGuess(); };

/* ---------- Explorador ---------- */
const AX = {
  f: { t: 'Any de debut', v: d => d.f, dom: [1992, 2027], ticks: [1995, 2005, 2015, 2025], f: v => v, jit: .7 },
  n: { t: 'Nombre d\'il·lustracions', v: d => d.n, dom: [9, 560], log: 1, ticks: [10, 30, 100, 300], f: v => fmt(v) },
  rm: { t: 'Part de rares i mítiques', v: d => d.rm, dom: [-.03, 1.03], ticks: [0, .25, .5, .75, 1], f: v => pc(v * 100, 0) },
  pr: { t: 'Part amb tractament prèmium', v: d => d.pr, dom: [-.03, 1.03], ticks: [0, .25, .5, .75, 1], f: v => pc(v * 100, 0) },
  pp: { t: 'Prima de preu', v: d => d.pp, dom: [.2, 24], log: 1, ticks: [.25, .5, 1, 2, 4, 8, 16], f: v => '×' + fmt(v, 2) }
};
const ec = $('#explorer'); let ex, eW, eH, P = [], sel = null, eh = null;
const sx = $('#ax'), sy = $('#ay'), fr = $('#from'), to = $('#to'), q = $('#q');
Object.entries(AX).forEach(([k, a]) => { sx.add(new Option(a.t, k, false, k === 'f')); sy.add(new Option(a.t, k, false, k === 'rm')); });
for (let y = 1993; y <= 2026; y++) { fr.add(new Option(y, y)); to.add(new Option(y, y, false, y === 2026)); }
to.value = 2026;
$('#names').innerHTML = A.filter(d => d.a && !hollow(d)).map(d => d.a).sort((a, b) => a.localeCompare(b, 'ca')).map(n => `<option value="${esc(n)}">`).join('');
const sc = (a, v, p0, p1) => { const g = a.log ? Math.log : z => z; return p0 + (p1 - p0) * (g(v) - g(a.dom[0])) / (g(a.dom[1]) - g(a.dom[0])); };
const jit = (i, s) => (Math.sin(i * s) * 43758.5453 % 1) * .5;
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function explore() {
  const X = AX[sx.value], Yx = AX[sy.value], on = new Set([...document.querySelectorAll('[name=g]:checked')].map(e => e.value));
  const only = $('#doc').checked;
  const s = norm(q.value.trim()), a = +fr.value, b = Math.max(a, +to.value), n = { w: 0, m: 0, u: 0, o: 0, d: 0 }; let hits = [];
  ex.clearRect(0, 0, eW, eH);
  const x0 = 62, x1 = eW - 18, y0 = eH - 62, y1 = 44;
  X.ticks.forEach(v => { const p = sc(X, v, x0, x1); rule(ex, p, y1, p, y0); label(ex, X.f(v), p, y0 + 22, { a: 'center' }); });
  Yx.ticks.forEach(v => { const p = sc(Yx, v, y0, y1); rule(ex, x0, p, x1, p); label(ex, Yx.f(v), x0 - 8, p + 5, { a: 'right' }); });
  label(ex, X.t, (x0 + x1) / 2, eH - 14, { a: 'center' }); label(ex, Yx.t, 14, 26);
  P = A.map((d, i) => {
    if (!on.has(d.g) || (only && d.s !== 1) || d.f < a || d.f > b || X.v(d) == null || Yx.v(d) == null) return null;
    n[d.g]++; if (d.s) n.d++;
    const hit = !s || (d.a && norm(d.a).includes(s)); if (s && hit) hits.push(d);
    return { x: sc(X, X.v(d) + (X.jit ? jit(i, 12.99) * X.jit : 0), x0, x1), y: sc(Yx, Yx.v(d) + (Yx.jit ? jit(i, 78.23) * Yx.jit : 0), y0, y1), a: hit ? 1 : .12, hit };
  });
  const r = eW < 520 ? 3.4 : 4.4;
  ['u', 'o', 'm', 'w'].forEach(g => P.forEach((p, i) => { if (!p || A[i].g !== g) return; ex.globalAlpha = p.hit ? .82 : .12; dot(ex, p.x, p.y, s && p.hit ? r + 1.5 : r, C[g], hollow(A[i])); }));
  ex.globalAlpha = 1;
  if (s && hits.length === 1 && sel !== hits[0].i) { sel = hits[0].i; card(); }
  [sel, eh].forEach(i => { if (i != null && P[i]) { ex.beginPath(); ex.arc(P[i].x, P[i].y, r + 4, 0, 7); ex.strokeStyle = C.text; ex.lineWidth = 2; ex.stroke(); } });
  const k = n.w + n.m, all = k + n.u + n.o;
  $('#summary').textContent = s && !hits.length ? 'Cap nom publicat coincideix amb la cerca. Quan el gènere és inferit, només hi consta el nom de pila.'
    : all === 0 ? 'Cap artista compleix aquests filtres.'
    : `${fmt(all)} artistes: ${fmt(n.w)} dones, ${fmt(n.m)} homes, ${fmt(n.u)} de gènere desconegut i ${fmt(n.o)} col·lectius.${n.w && n.m ? ` Les dones són el ${pc(100 * n.w / k)} dels de gènere conegut.` : ''}${k ? ` El gènere té font explícita en ${fmt(n.d)} i és inferit pel nom en ${fmt(k - n.d)}.` : ''}`;
}
function card() {
  const el = $('#card');
  if (sel == null) { el.innerHTML = '<h3>Tria un punt</h3><p>Aquí en veuràs la fitxa: quan va debutar, quant ha dibuixat i quins encàrrecs té.</p>'; return; }
  const d = A[sel];
  el.innerHTML = `<h3>${esc(who(d))}</h3><p><i class="sw ${d.g}"></i>${gen(d)}</p><dl>
    <dt>Il·lustracions</dt><dd>${fmt(d.n)}</dd><dt>Anys</dt><dd>${d.f === d.l ? d.f : d.f + '–' + d.l}</dd>
    <dt>Rares i mítiques</dt><dd>${pc(d.rm * 100, 0)}</dd><dt>Tractament prèmium</dt><dd>${pc(d.pr * 100, 0)}</dd>
    <dt>Prima de preu</dt><dd>${d.pp == null ? '–' : '×' + fmt(d.pp, 2)}</dd><dt>Preu medià</dt><dd>${d.eur == null ? '–' : d.eur.toLocaleString('ca-ES', { style: 'currency', currency: 'EUR' })}</dd></dl>
    ${d.a && !hollow(d) ? `<a href="https://scryfall.com/search?q=${encodeURIComponent(`artist:"${d.a}" unique:art`)}" target="_blank" rel="noopener">Mira'n les cartes a Scryfall</a>` : ''}`;
}
const at = e => { const b = ec.getBoundingClientRect(); return nearest(P, e.clientX - b.left, e.clientY - b.top, 18); };
ec.addEventListener('pointermove', e => { const i = at(e), v = i < 0 ? null : i; if (v !== eh) { eh = v; explore(); } });
ec.addEventListener('pointerleave', () => { eh = null; explore(); });
ec.addEventListener('click', e => { const i = at(e); if (i >= 0) { sel = i; card(); explore(); } });
ec.addEventListener('keydown', e => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault();
  const O = P.map((p, i) => p && p.hit ? i : -1).filter(i => i >= 0).sort((a, b) => P[a].x - P[b].x || P[a].y - P[b].y); if (!O.length) return;
  const c = O.indexOf(sel); sel = O[(c + (e.key === 'ArrowRight' ? 1 : c < 0 ? 0 : -1) + O.length) % O.length]; card(); explore();
});
[sx, sy, fr, to, $('#doc'), ...document.querySelectorAll('[name=g]')].forEach(e => e.addEventListener('change', () => {
  if (+to.value < +fr.value) { if (e === fr) to.value = fr.value; else fr.value = to.value; } explore();
}));
q.addEventListener('input', explore);

/* ---------- Taula ---------- */
$('#table').insertAdjacentHTML('beforeend', '<thead><tr><th scope="col">Any</th><th scope="col">Dones</th><th scope="col">Homes</th><th scope="col">Desconegut</th><th scope="col">% artistes</th><th scope="col">% només amb font</th><th scope="col">% il·lustracions</th></tr></thead><tbody>'
  + Y.map(d => `<tr><th scope="row">${d.y}</th><td>${d.w}</td><td>${d.m}</td><td>${d.u}</td><td>${pc(d.p)}</td><td>${pc(d.dp)}</td><td>${pc(d.ip)}</td></tr>`).join('') + '</tbody>');

/* ---------- Mida i arrencada ---------- */
function resize() {
  const w0 = W; ({ x: ctx, W, H } = fit(cv)); ({ x: ex, W: eW, H: eH } = fit(ec));
  if (!w0) now.forEach(p => { p.x = W / 2; p.y = H / 2; });
  go(cur, true); drawGuess(); explore(); observe();
}
let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { const b = cv.getBoundingClientRect(), c = ec.getBoundingClientRect(); if (b.width !== W || b.height !== H || c.width !== eW || c.height !== eH) resize(); }, 80); }).observe(document.body);
card(); resize();
})();
