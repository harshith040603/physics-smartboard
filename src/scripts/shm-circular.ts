/* ═══════════ SHM Studio · SHM and Circular Motion ═══════════
   Animation-only lesson. Three screens on window.SCREEN_INIT:

     shadow - a ball in uniform circular motion and its shadow on the
              horizontal diameter. Velocity / acceleration components,
              a "hide the circle" reveal, and drag-to-scrub.
     sine   - the shadow's x is lifted off the axis every 30°, stood up
              at its time slot, and the dots become x = A sin ωt.
              A second mode runs it continuously.
     match  - circle quantities ↔ SHM quantities: radius ↔ A,
              angular speed ↔ ω, starting angle ↔ φ, revolution ↔ T.

   Convention (same as the lecture deck): the angle is measured from the
   TOP of the circle, the ball goes clockwise, and the shadow is cast on
   the horizontal diameter, so x = A sin(ωt + φ).

   Every p5 instance is built lazily: hidden .screen sections are
   display:none, so a canvas created early would have zero width.      */

import p5 from 'p5';
import katex from 'katex';
import 'katex/dist/katex.min.css';

/* ───────── brand palette (matches the tokens in global.css) ───────── */
const C = {
  navy: '#102757',
  dark: '#2D5990',
  accent: '#00A0E3',
  red: '#e11d48',
  green: '#16a34a',
  amber: '#f59e0b',
  violet: '#7c3aed',
  paper: '#f4f8fc',
  grey: '#7689a0',
  ring: '#3b5b8f',
  coral: '#e8645a',     // the ball, as in the lecture deck
};

const TAU = Math.PI * 2;
const KO = { throwOnError: false, displayMode: false };

/* ───────── small helpers ───────── */
function el(id: string) { return document.getElementById(id)!; }
function slider(id: string) { return document.getElementById(id) as HTMLInputElement; }
function dt(p: p5) { return Math.min(p.deltaTime || 16.7, 100) / 1000; }
function clamp(v: number, a: number, b: number) { return Math.max(a, Math.min(b, v)); }
function easeIO(u: number) { u = clamp(u, 0, 1); return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; }
function ctx(p: p5) { return p.drawingContext as CanvasRenderingContext2D; }
function dashed(p: p5, on: boolean, pat: number[] = [7, 6]) { ctx(p).setLineDash(on ? pat : []); }

function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function arrow(p: p5, x1: number, y1: number, x2: number, y2: number, col: string, w = 3, head = 13) {
  const L = Math.hypot(x2 - x1, y2 - y1);
  if (L < 1.5) return;
  const h = Math.min(head, L * 0.6);
  const a = Math.atan2(y2 - y1, x2 - x1);
  p.stroke(col); p.strokeWeight(w);
  p.line(x1, y1, x2 - h * 0.75 * Math.cos(a), y2 - h * 0.75 * Math.sin(a));
  p.noStroke(); p.fill(col);
  p.triangle(
    x2, y2,
    x2 - h * Math.cos(a - 0.42), y2 - h * Math.sin(a - 0.42),
    x2 - h * Math.cos(a + 0.42), y2 - h * Math.sin(a + 0.42),
  );
}

interface TxtOpts { size?: number; col?: string; align?: 'left' | 'center' | 'right'; v?: 'top' | 'center' | 'baseline'; math?: boolean; bold?: boolean; }
function txt(p: p5, s: string, x: number, y: number, o: TxtOpts = {}) {
  p.noStroke();
  p.fill(o.col ?? C.navy);
  if (o.math) { p.textFont('Georgia'); p.textStyle(p.BOLDITALIC); }
  else { p.textFont('Montserrat'); p.textStyle(o.bold === false ? p.NORMAL : p.BOLD); }
  p.textSize(o.size ?? 16);
  const h = o.align === 'center' ? p.CENTER : o.align === 'right' ? p.RIGHT : p.LEFT;
  const v = o.v === 'top' ? p.TOP : o.v === 'baseline' ? p.BASELINE : p.CENTER;
  p.textAlign(h, v);
  p.text(s, x, y);
  p.textStyle(p.NORMAL);
}

/** Same throttling idea for KaTeX: only re-render when the string changes. */
const katexCache = new Map<string, string>();
function tex(id: string, s: string) {
  if (katexCache.get(id) === s) return;
  katexCache.set(id, s);
  katex.render(s, el(id), KO);
}

function setText(id: string, s: string) {
  const e = el(id);
  if (e.textContent !== s) e.textContent = s;
}

function sgn(v: number, dp: number) {
  const r = v.toFixed(dp);
  if (/^-?0\.?0*$/.test(r)) return (0).toFixed(dp);
  return (v > 0 ? '+' : '') + r.replace('-', '−');
}

function canvasH(w: number) { return clamp(Math.round(w * 0.42), 480, 640); }
function waveH(w: number) { return clamp(Math.round(w * 0.46), 500, 680); }

/** Angle in degrees as a multiple of π, for the phase constant. */
function piFrac(deg: number) {
  if (deg === 0) return '0';
  const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
  let n = Math.round(deg / 15), d = 12;
  const k = g(Math.abs(n), d);
  n /= k; d /= k;
  const sign = n < 0 ? '-' : '';
  const num = Math.abs(n) === 1 ? '\\pi' : `${Math.abs(n)}\\pi`;
  return d === 1 ? `${sign}${num}` : `${sign}\\tfrac{${num}}{${d}}`;
}

/* ───────── pointer: drag the ball (touch + mouse) ───────── */
function onDrag(
  p: p5, holder: HTMLElement,
  hit: (x: number, y: number) => boolean,
  move: (x: number, y: number) => void,
  end: () => void = () => {},
) {
  const cv = holder.querySelector('canvas')!;
  let active = false;
  const pos = (e: PointerEvent) => {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * (p.width / r.width), (e.clientY - r.top) * (p.height / r.height)];
  };
  cv.addEventListener('pointerdown', (e) => {
    const [x, y] = pos(e);
    if (!hit(x, y)) return;
    active = true;
    cv.setPointerCapture(e.pointerId);
    move(x, y);
    e.preventDefault();
  });
  cv.addEventListener('pointermove', (e) => {
    const [x, y] = pos(e);
    cv.style.cursor = active ? 'grabbing' : hit(x, y) ? 'grab' : 'default';
    if (active) move(x, y);
  });
  const stop = () => { if (active) { active = false; end(); } };
  cv.addEventListener('pointerup', stop);
  cv.addEventListener('pointercancel', stop);
}

/* ══════════════════════════════════════════════════════════════════════
   The reference circle - shared by all three screens
   ══════════════════════════════════════════════════════════════════════ */

interface Geo { cx: number; cy: number; R: number; Rmax: number; axisY: number; }
interface RefOpts {
  fade?: number;          // 0 hides the circle, ball and radius (the shadow stays)
  phi?: number;           // starting angle, radians from the top
  marks30?: boolean;      // little dots every 30° round the circle
  hlRadius?: boolean;
  hlOmega?: boolean;
  hlPhase?: boolean;
  xBar?: boolean;         // the amber "x" stick from O to the shadow
}

function ballPos(g: Geo, th: number) {
  return { bx: g.cx + g.R * Math.sin(th), by: g.cy - g.R * Math.cos(th) };
}

function drawRef(p: p5, g: Geo, th: number, o: RefOpts = {}) {
  const { cx, cy, R, Rmax, axisY } = g;
  const fade = o.fade ?? 1;
  const phi = o.phi ?? 0;
  const { bx, by } = ballPos(g, th);
  const c = ctx(p);

  /* shadow axis - always visible */
  const half = Rmax + 38;
  p.stroke(C.navy); p.strokeWeight(2.5);
  p.line(cx - half, axisY, cx + half, axisY);
  p.strokeWeight(2.5);
  for (const x of [cx - R, cx, cx + R]) p.line(x, axisY - 9, x, axisY + 9);
  txt(p, '−A', cx - R, axisY + 30, { math: true, size: 20, align: 'center' });
  txt(p, 'O', cx, axisY + 30, { math: true, size: 20, align: 'center' });
  txt(p, 'A', cx + R, axisY + 30, { math: true, size: 20, align: 'center' });

  if (fade > 0.01) {
    c.globalAlpha = fade;

    /* vertical reference through the centre: "from the top" */
    p.stroke(rgba(C.navy, 0.45)); p.strokeWeight(1.5);
    dashed(p, true, [5, 6]);
    p.line(cx, cy - R - 16, cx, axisY);
    dashed(p, false);

    /* the circle */
    p.noFill();
    p.stroke(o.hlRadius ? C.accent : C.ring);
    p.strokeWeight(o.hlRadius ? 5 : 3);
    p.circle(cx, cy, 2 * R);

    if (o.marks30) {
      p.noStroke(); p.fill(rgba(C.ring, 0.55));
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        p.circle(cx + R * Math.sin(a), cy - R * Math.cos(a), 7);
      }
    }

    /* ω arrow over the top, pointing clockwise */
    {
      const rr = R + 26;
      const a0 = -Math.PI / 2 - 0.42, a1 = -Math.PI / 2 + 0.36;
      p.noFill(); p.stroke(C.amber); p.strokeWeight(o.hlOmega ? 6 : 3.5);
      p.arc(cx, cy, 2 * rr, 2 * rr, a0, a1);
      const tipA = a1 + 0.08;
      const tx = cx + rr * Math.cos(tipA), ty = cy + rr * Math.sin(tipA);
      const dx = -Math.sin(tipA), dy = Math.cos(tipA);
      const h = o.hlOmega ? 17 : 13;
      p.noStroke(); p.fill(C.amber);
      p.triangle(
        tx, ty,
        tx - h * dx + h * 0.45 * dy, ty - h * dy - h * 0.45 * dx,
        tx - h * dx - h * 0.45 * dy, ty - h * dy + h * 0.45 * dx,
      );
      txt(p, 'ω', cx, cy - rr - 18, { math: true, size: o.hlOmega ? 26 : 21, align: 'center', col: '#b45309' });
    }

    /* starting angle φ (only drawn when it is not zero) */
    const top = -Math.PI / 2;
    if (Math.abs(phi) > 1e-6) {
      const r = R * 0.26;
      p.noFill(); p.stroke(C.coral); p.strokeWeight(o.hlPhase ? 5 : 3);
      p.arc(cx, cy, 2 * r, 2 * r, top + Math.min(0, phi), top + Math.max(0, phi));
      const m = top + phi / 2;
      txt(p, 'φ', cx + (r + 16) * Math.cos(m), cy + (r + 16) * Math.sin(m), { math: true, size: o.hlPhase ? 24 : 19, align: 'center', col: C.coral });
      /* ghost of the starting position */
      const s = ballPos(g, phi);
      p.stroke(rgba(C.coral, 0.5)); p.strokeWeight(1.5); dashed(p, true, [4, 5]);
      p.line(cx, cy, s.bx, s.by);
      dashed(p, false);
      p.noFill(); p.stroke(rgba(C.coral, 0.7)); p.strokeWeight(2);
      p.circle(s.bx, s.by, 22);
    }

    /* angle turned since the start: ωt */
    {
      const turned = ((th - phi) % TAU + TAU) % TAU;
      if (turned > 0.02) {
        const r = R * 0.42;
        p.noFill(); p.stroke(C.accent); p.strokeWeight(3);
        p.arc(cx, cy, 2 * r, 2 * r, top + phi, top + phi + turned);
        const m = top + phi + turned / 2;
        txt(p, 'ωt', cx + (r + 22) * Math.cos(m), cy + (r + 22) * Math.sin(m), { math: true, size: 19, align: 'center', col: C.accent });
      }
    }

    /* radius */
    p.stroke(o.hlRadius ? C.accent : C.navy); p.strokeWeight(o.hlRadius ? 5 : 3);
    p.line(cx, cy, bx, by);
    p.noStroke(); p.fill(C.navy); p.circle(cx, cy, 9);
    {
      const mx = (cx + bx) / 2, my = (cy + by) / 2;
      const nx = -(by - cy) / R, ny = (bx - cx) / R;           // normal to the radius
      txt(p, 'A', mx + nx * 18, my + ny * 18, { math: true, size: o.hlRadius ? 26 : 21, align: 'center', col: o.hlRadius ? C.accent : C.navy });
    }

    /* drop line from the ball to its shadow */
    p.stroke(C.coral); p.strokeWeight(2.5); dashed(p, true, [8, 7]);
    p.line(bx, by, bx, axisY);
    dashed(p, false);

    /* the ball */
    p.stroke('#fff'); p.strokeWeight(3); p.fill(C.coral);
    p.circle(bx, by, 30);

    c.globalAlpha = 1;
  }

  /* x stick from O to the shadow */
  if (o.xBar !== false && Math.abs(bx - cx) > 1) {
    p.stroke(rgba(C.amber, 0.9)); p.strokeWeight(7); p.strokeCap(p.SQUARE);
    p.line(cx, axisY, bx, axisY);
    p.strokeCap(p.ROUND);
  }

  /* the shadow */
  p.stroke('#fff'); p.strokeWeight(3); p.fill(C.dark);
  p.circle(bx, axisY, 28);
}

/* ══════════════════════════════════════════════════════════════════════
   1 · THE SHADOW
   ══════════════════════════════════════════════════════════════════════ */

const sh = {
  A: 5, w: 1, th: 0, playing: true,
  vel: false, acc: false, only: false, fade: 1, dragging: false,
};

function shadowGeo(p: p5) {
  const W = p.width, H = p.height;
  const panel = W >= 1000 ? Math.min(420, W * 0.3) : 0;
  const sceneW = W - panel;
  const Rmax = Math.min((H - 200) / 2, sceneW * 0.3);
  const cx = sceneW / 2 + (panel ? 10 : 0);
  const cy = 78 + Rmax;
  const axisY = cy + Rmax + 62;
  const R = (sh.A / 8) * Rmax;
  return { g: { cx, cy, R, Rmax, axisY } as Geo, panel };
}

function signedBar(p: p5, x: number, y: number, w: number, frac: number, col: string, title: string, value: string, centred = true) {
  txt(p, title, x, y, { size: 15, col: C.navy, v: 'baseline' });
  txt(p, value, x + w, y, { size: 16, col, align: 'right', v: 'baseline' });
  const by = y + 12, bh = 22;
  p.noStroke(); p.fill('#e3eaf3');
  p.rect(x, by, w, bh, 11);
  p.fill(col);
  if (centred) {
    const mid = x + w / 2;
    const len = (w / 2) * clamp(frac, -1, 1);
    if (Math.abs(len) > 0.5) p.rect(Math.min(mid, mid + len), by, Math.abs(len), bh, 6);
    p.stroke(C.navy); p.strokeWeight(2);
    p.line(mid, by - 4, mid, by + bh + 4);
  } else {
    p.rect(x, by, w * clamp(frac, 0, 1), bh, 11);
  }
}

let shReadoutClock = 0;
function shadowReadouts() {
  const x = sh.A * Math.sin(sh.th);
  const v = sh.A * sh.w * Math.cos(sh.th);
  const a = -sh.w * sh.w * x;
  const deg = ((sh.th * 180) / Math.PI % 360 + 360) % 360;
  setText('shTh', `${deg.toFixed(0)}°`);
  setText('shX', `${sgn(x, 2)} cm`);
  setText('shV', `${sgn(v, 2)} cm/s`);
  setText('shAc', `${sgn(a, 2)} cm/s²`);
  tex('shWork', String.raw`x = A\sin\omega t = ${sh.A.toFixed(1)}\sin(${deg.toFixed(0)}^\circ) = \mathbf{${x.toFixed(2)}}\ \text{cm}
    \qquad v = A\omega\cos\omega t = \mathbf{${v.toFixed(2)}}\ \text{cm/s}
    \qquad a = -\omega^2 x = \mathbf{${a.toFixed(2)}}\ \text{cm/s}^2`);
}

const shadowSketch = (p: p5) => {
  const holder = el('shShadowCanvas');

  p.setup = () => {
    p.createCanvas(holder.clientWidth, canvasH(holder.clientWidth));
    p.pixelDensity(Math.min(2, window.devicePixelRatio || 1));
    onDrag(
      p, holder,
      (x, y) => {
        if (sh.fade < 0.5) return false;
        const { g } = shadowGeo(p);
        const { bx, by } = ballPos(g, sh.th);
        return Math.hypot(x - bx, y - by) < 46;
      },
      (x, y) => {
        const { g } = shadowGeo(p);
        if (!sh.dragging) { sh.dragging = true; setShPlaying(false); }
        const a = Math.atan2(x - g.cx, -(y - g.cy));
        let d = a - (((sh.th % TAU) + TAU) % TAU);
        d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
        sh.th += d;
      },
      () => { sh.dragging = false; },
    );
  };
  p.windowResized = () => { p.resizeCanvas(holder.clientWidth, canvasH(holder.clientWidth)); };

  p.draw = () => {
    const d = dt(p);
    if (sh.playing) sh.th += sh.w * d;
    sh.fade += ((sh.only ? 0 : 1) - sh.fade) * (1 - Math.exp(-6 * d));

    p.background('#fff');
    const { g, panel } = shadowGeo(p);
    const { cx, cy, R, axisY } = g;
    const th = sh.th;
    const { bx, by } = ballPos(g, th);

    drawRef(p, g, th, { fade: sh.fade });

    /* captions */
    if (sh.fade > 0.05) {
      ctx(p).globalAlpha = sh.fade;
      txt(p, 'ball: uniform circular motion', 26, 30, { size: 17, col: C.coral });
      ctx(p).globalAlpha = 1;
    }
    txt(p, 'shadow: SHM', cx + g.Rmax + 46, axisY, { size: 17, col: C.dark });

    /* velocity: the ball's, and the horizontal part that the shadow gets */
    const Lv = 0.62 * R, La = 0.5 * R;
    if (sh.vel) {
      const vx = Math.cos(th), vy = Math.sin(th);
      if (sh.fade > 0.05) {
        ctx(p).globalAlpha = sh.fade;
        p.stroke(rgba(C.amber, 0.75)); p.strokeWeight(2); dashed(p, true, [5, 5]);
        p.line(bx + Lv * vx, by + Lv * vy, bx + Lv * vx, by);
        p.line(bx, by, bx + Lv * vx, by);
        dashed(p, false);
        arrow(p, bx, by, bx + Lv * vx, by + Lv * vy, C.amber, 4.5, 15);
        txt(p, 'Aω', bx + Lv * vx + 16 * Math.sign(vx || 1), by + Lv * vy, { math: true, size: 18, col: '#b45309', align: vx >= 0 ? 'left' : 'right' });
        ctx(p).globalAlpha = 1;
      }
      arrow(p, bx, axisY - 24, bx + Lv * vx, axisY - 24, C.amber, 4.5, 14);
      if (Math.abs(vx) > 0.12) txt(p, 'v', bx + Lv * vx + 12 * Math.sign(vx), axisY - 24, { math: true, size: 19, col: '#b45309', align: vx > 0 ? 'left' : 'right' });
    }
    if (sh.acc) {
      const ax = -Math.sin(th), ay = Math.cos(th);
      if (sh.fade > 0.05) {
        ctx(p).globalAlpha = sh.fade;
        arrow(p, bx, by, bx + La * ax, by + La * ay, C.violet, 4.5, 15);
        ctx(p).globalAlpha = 1;
      }
      const yA = sh.vel ? axisY - 50 : axisY - 24;
      arrow(p, bx, yA, bx + La * ax, yA, C.violet, 4.5, 14);
      if (Math.abs(ax) > 0.12) txt(p, 'a', bx + La * ax + 12 * Math.sign(ax), yA, { math: true, size: 19, col: C.violet, align: ax > 0 ? 'left' : 'right' });
    }

    /* side panel: what stays the same, what changes */
    if (panel) {
      const x0 = p.width - panel + 6, w = panel - 40;
      p.noStroke(); p.fill(C.paper);
      p.rect(x0 - 18, 22, panel - 6, p.height - 44, 16);
      txt(p, 'BALL vs SHADOW', x0, 52, { size: 14, col: C.grey, v: 'baseline' });
      const s = Math.sin(th), co = Math.cos(th);
      const A = sh.A, w0 = sh.w;
      const rowH = Math.min(96, (p.height - 120) / 4);
      let y = 92;
      signedBar(p, x0, y, w, 1, C.coral, 'Ball speed  (= Aω)', `${(A * w0).toFixed(2)} cm/s`, false);
      txt(p, 'never changes', x0, y + 50, { size: 13, col: C.grey, bold: false, v: 'baseline' });
      y += rowH;
      signedBar(p, x0, y, w, s, C.dark, 'Shadow position x', `${sgn(A * s, 2)} cm`);
      y += rowH;
      signedBar(p, x0, y, w, co, C.amber, 'Shadow velocity v', `${sgn(A * w0 * co, 2)} cm/s`);
      y += rowH;
      signedBar(p, x0, y, w, -s, C.violet, 'Shadow accel. a = −ω²x', `${sgn(-w0 * w0 * A * s, 2)} cm/s²`);
    }

    /* dragging hint */
    if (!sh.playing && sh.fade > 0.5 && !sh.dragging) {
      txt(p, 'drag the ball', bx, by - 34, { size: 13, col: C.grey, align: 'center', bold: false });
    }

    shReadoutClock += d;
    if (shReadoutClock > 0.08) { shReadoutClock = 0; shadowReadouts(); }
    void cy;
  };
};

function setShPlaying(on: boolean) {
  sh.playing = on;
  el('shPlay').textContent = on ? '❚❚ Pause' : '▶ Play';
}

function shadowWire() {
  el('shPlay').addEventListener('click', () => setShPlaying(!sh.playing));
  el('shReset').addEventListener('click', () => { sh.th = 0; shadowReadouts(); });
  slider('shA').addEventListener('input', () => {
    sh.A = +slider('shA').value;
    setText('shAVal', `${sh.A.toFixed(1)} cm`);
    shadowReadouts();
  });
  slider('shW').addEventListener('input', () => {
    sh.w = +slider('shW').value;
    setText('shWVal', `${sh.w.toFixed(1)} rad/s`);
    shadowReadouts();
  });
  const tog = (id: string, key: 'vel' | 'acc' | 'only', on: string, off: string) => {
    el(id).addEventListener('click', () => {
      sh[key] = !sh[key];
      el(id).classList.toggle('on', sh[key]);
      el(id).textContent = sh[key] ? on : off;
    });
  };
  tog('shVel', 'vel', 'Velocity ✓', 'Velocity');
  tog('shAcc', 'acc', 'Acceleration ✓', 'Acceleration');
  tog('shOnly', 'only', 'Show the circle', 'Hide the circle');
  shadowReadouts();
}

/* ══════════════════════════════════════════════════════════════════════
   Layout shared by "sine" and "match": circle on the left, shadow axis
   under it, x-t graph to the right sharing the axis line's height.
   ══════════════════════════════════════════════════════════════════════ */

function waveGeo(p: p5) {
  const W = p.width, H = p.height;
  const Rmax = clamp(Math.min((H - 198) / 3, W * 0.12), 70, 175);
  const cx = 44 + Rmax + 34;
  const cy = 70 + Rmax;
  const axisY = cy + Rmax + 60;
  const gx0 = cx + Rmax + 130;
  const gx1 = W - 56;
  return { cx, cy, Rmax, axisY, gx0, gx1, gy: axisY };
}

function graphAxes(p: p5, gx0: number, gx1: number, gy: number, R: number, ticks: Array<{ x: number; lab: string; sub?: string }>, hlAmp = false) {
  /* ±A guides */
  p.stroke(rgba(hlAmp ? C.accent : C.grey, hlAmp ? 0.9 : 0.45)); p.strokeWeight(hlAmp ? 2.5 : 1.5);
  dashed(p, true, [6, 7]);
  p.line(gx0, gy - R, gx1, gy - R);
  p.line(gx0, gy + R, gx1, gy + R);
  dashed(p, false);
  txt(p, 'A', gx0 - 14, gy - R, { math: true, size: hlAmp ? 24 : 19, align: 'right', col: hlAmp ? C.accent : C.navy });
  txt(p, '−A', gx0 - 14, gy + R, { math: true, size: hlAmp ? 24 : 19, align: 'right', col: hlAmp ? C.accent : C.navy });

  /* ticks */
  p.stroke(C.navy); p.strokeWeight(1.5);
  for (const t of ticks) {
    p.stroke(rgba(C.grey, 0.25)); p.strokeWeight(1);
    p.line(t.x, gy - R - 6, t.x, gy + R + 6);
    p.stroke(C.navy); p.strokeWeight(2);
    p.line(t.x, gy - 6, t.x, gy + 6);
    txt(p, t.lab, t.x, gy + R + 26, { size: 15, align: 'center', col: C.navy });
    if (t.sub) txt(p, t.sub, t.x, gy + R + 46, { size: 12.5, align: 'center', col: C.grey, bold: false });
  }

  /* axes */
  arrow(p, gx0, gy, gx1 + 26, gy, C.navy, 2.5, 13);
  arrow(p, gx0, gy + R + 14, gx0, gy - R - 34, C.navy, 2.5, 13);
  txt(p, 't', gx1 + 30, gy - 16, { math: true, size: 21 });
  txt(p, 'x', gx0 + 14, gy - R - 32, { math: true, size: 21 });
  txt(p, 'O', gx0 - 14, gy + 16, { math: true, size: 17, align: 'right' });
}

function curve(p: p5, f: (u: number) => [number, number], u0: number, u1: number, col: string, w: number, n = 240) {
  if (u1 <= u0) return;
  p.noFill(); p.stroke(col); p.strokeWeight(w);
  p.beginShape();
  for (let i = 0; i <= n; i++) {
    const [x, y] = f(u0 + ((u1 - u0) * i) / n);
    p.vertex(x, y);
  }
  p.endShape();
}

/* ══════════════════════════════════════════════════════════════════════
   2 · CIRCLE TO SINE GRAPH
   ══════════════════════════════════════════════════════════════════════ */

const STEP = Math.PI / 6;        // 30°
const MAXSTEP = 24;              // two revolutions fill the graph

const sn = {
  mode: 'step' as 'step' | 'run',
  /* step mode */
  k: 0, phase: 'idle' as 'idle' | 'turn' | 'fly', u: 0, auto: false, wait: 0, join: false,
  /* run mode */
  th: 0, T: 6, playing: true, hold: 0,
};

function snTheta() {
  if (sn.mode === 'run') return sn.th;
  if (sn.phase === 'turn') return (sn.k + easeIO(sn.u)) * STEP;
  if (sn.phase === 'fly') return (sn.k + 1) * STEP;
  return sn.k * STEP;
}

function snNext() {
  if (sn.mode !== 'step' || sn.phase !== 'idle') return;
  if (sn.k >= MAXSTEP) { setSnAuto(false); return; }
  sn.phase = 'turn'; sn.u = 0;
}

function setSnAuto(on: boolean) {
  sn.auto = on;
  el('snAuto').textContent = on ? '❚❚ Stop' : '▶ Auto';
  el('snAuto').classList.toggle('on', on);
  if (on) snNext();
}

function snReset() {
  sn.k = 0; sn.phase = 'idle'; sn.u = 0; sn.wait = 0;
  setSnAuto(false);
}

let snReadoutClock = 0;
function sineReadouts() {
  const th = snTheta();
  setText('snTh', `${Math.round((th * 180) / Math.PI)}°`);
  setText('snT', `${(th / TAU).toFixed(2)} T`);
  setText('snX', `${sgn(Math.sin(th), 2)} A`);
  setText('snRev', `${Math.floor(th / TAU + 1e-6)}`);
}

const sineSketch = (p: p5) => {
  const holder = el('shSineCanvas');
  p.setup = () => {
    p.createCanvas(holder.clientWidth, waveH(holder.clientWidth));
    p.pixelDensity(Math.min(2, window.devicePixelRatio || 1));
  };
  p.windowResized = () => { p.resizeCanvas(holder.clientWidth, waveH(holder.clientWidth)); };

  p.draw = () => {
    const d = dt(p);

    /* ── advance ── */
    if (sn.mode === 'step') {
      if (sn.phase === 'turn') {
        sn.u += d / 0.7;
        if (sn.u >= 1) { sn.phase = 'fly'; sn.u = 0; }
      } else if (sn.phase === 'fly') {
        sn.u += d / 1.0;
        if (sn.u >= 1) {
          sn.k++; sn.phase = 'idle'; sn.u = 0; sn.wait = 0.35;
          if (sn.k >= MAXSTEP) setSnAuto(false);
        }
      } else if (sn.auto) {
        sn.wait -= d;
        if (sn.wait <= 0) snNext();
      }
    } else if (sn.playing) {
      if (sn.th >= 2 * TAU) {
        sn.hold += d;
        if (sn.hold > 1.4) { sn.th = 0; sn.hold = 0; }
      } else {
        sn.th = Math.min(2 * TAU, sn.th + (TAU / sn.T) * d);
      }
    }

    /* ── draw ── */
    p.background('#fff');
    const L = waveGeo(p);
    const R = L.Rmax;
    const g: Geo = { cx: L.cx, cy: L.cy, R, Rmax: R, axisY: L.axisY };
    const th = snTheta();
    const gw = L.gx1 - L.gx0 - 10;
    const px = (a: number) => L.gx0 + (a / (2 * TAU)) * gw;
    const py = (a: number) => L.gy - R * Math.sin(a);

    const ticks = [];
    const tl = ['', 'T/4', 'T/2', '3T/4', 'T', '5T/4', '3T/2', '7T/4', '2T'];
    for (let i = 1; i <= 8; i++) ticks.push({ x: px((i * Math.PI) / 2), lab: tl[i], sub: `${i * 90}°` });
    graphAxes(p, L.gx0, L.gx1, L.gy, R, ticks);

    drawRef(p, g, th, { marks30: sn.mode === 'step' });

    /* headline */
    txt(p, 'x = A sin ωt', L.gx0, 42, { math: true, size: 30, col: C.coral });
    txt(p, sn.mode === 'step'
      ? 'Lift the shadow\'s x off the axis, stand it up at its time.'
      : 'One turn of the ball draws one full wave.', L.gx0, 82, { size: 16, col: C.grey, bold: false });

    if (sn.mode === 'step') {
      const done = sn.k;
      /* sine curve through the dots */
      if (sn.join && done > 0) {
        curve(p, (a) => [px(a), py(a)], 0, done * STEP, C.coral, 4, done * 12);
      }
      /* the stamped sticks and dots */
      for (let i = 0; i <= done; i++) {
        const a = i * STEP, x = px(a), y = py(a);
        p.stroke(rgba(C.amber, 0.55)); p.strokeWeight(5); p.strokeCap(p.SQUARE);
        p.line(x, L.gy, x, y);
        p.strokeCap(p.ROUND);
        p.stroke('#fff'); p.strokeWeight(2.5); p.fill(C.dark);
        p.circle(x, y, 15);
      }
      /* the stick in flight */
      if (sn.phase === 'fly') {
        const a = (sn.k + 1) * STEP;
        const len = R * Math.sin(a);
        const e = easeIO(sn.u);
        const lift = Math.sin(Math.PI * e) * 46;               // a little hop on the way
        const bxp = L.cx + (px(a) - L.cx) * e;
        const byp = L.axisY - lift;
        const ang = -Math.PI / 2 * e;
        const ex = bxp + len * Math.cos(ang), ey = byp + len * Math.sin(ang);
        p.stroke(C.amber); p.strokeWeight(8); p.strokeCap(p.SQUARE);
        p.line(bxp, byp, ex, ey);
        p.strokeCap(p.ROUND);
        p.stroke('#fff'); p.strokeWeight(2.5); p.fill(C.dark);
        p.circle(ex, ey, 16);
      }
      if (done >= 12 && !sn.join && sn.phase === 'idle') {
        txt(p, 'One full turn done - tap "Join the dots"', L.gx0 + 20, L.gy + R + 70 > p.height - 14 ? p.height - 16 : L.gy + R + 70, { size: 15, col: C.coral });
      }
    } else {
      /* continuous: the trace so far, the live stick, and the pen */
      curve(p, (a) => [px(a), py(a)], 0, th, C.coral, 4, Math.max(8, Math.round(th * 30)));
      const x = px(th), y = py(th);
      p.stroke(C.amber); p.strokeWeight(7); p.strokeCap(p.SQUARE);
      p.line(x, L.gy, x, y);
      p.strokeCap(p.ROUND);
      p.stroke('#fff'); p.strokeWeight(3); p.fill(C.dark);
      p.circle(x, y, 18);
      /* mark each completed revolution on the graph */
      for (let n = 1; n <= Math.floor(th / TAU + 1e-6); n++) {
        p.noStroke(); p.fill(rgba(C.dark, 0.1));
        p.rect(px((n - 1) * TAU), L.gy - R - 8, px(n * TAU) - px((n - 1) * TAU), 2 * R + 16, 6);
        txt(p, `revolution ${n} = wave ${n}`, (px((n - 1) * TAU) + px(n * TAU)) / 2, L.gy - R - 22, { size: 14, col: C.dark, align: 'center' });
      }
    }

    snReadoutClock += d;
    if (snReadoutClock > 0.06) { snReadoutClock = 0; sineReadouts(); }
  };
};

function setSnPlaying(on: boolean) {
  sn.playing = on;
  el('snPlay').textContent = on ? '❚❚ Pause' : '▶ Play';
}

function sineWire() {
  const tabs = el('snTabs');
  tabs.querySelectorAll<HTMLButtonElement>('.sh-chip').forEach((b) => {
    b.addEventListener('click', () => {
      tabs.querySelectorAll('.sh-chip').forEach((x) => x.classList.toggle('active', x === b));
      sn.mode = b.dataset.mode as 'step' | 'run';
      el('snStepBtns').style.display = sn.mode === 'step' ? '' : 'none';
      el('snRunBtns').style.display = sn.mode === 'run' ? '' : 'none';
      if (sn.mode === 'run') { sn.th = 0; sn.hold = 0; setSnPlaying(true); setSnAuto(false); }
      else snReset();
      sineReadouts();
    });
  });
  el('snNext').addEventListener('click', () => { setSnAuto(false); snNext(); });
  el('snAuto').addEventListener('click', () => setSnAuto(!sn.auto));
  el('snJoin').addEventListener('click', () => {
    sn.join = !sn.join;
    el('snJoin').classList.toggle('on', sn.join);
  });
  el('snReset').addEventListener('click', () => { snReset(); sineReadouts(); });
  el('snPlay').addEventListener('click', () => setSnPlaying(!sn.playing));
  el('snRunReset').addEventListener('click', () => { sn.th = 0; sn.hold = 0; setSnPlaying(true); });
  el('snRunBtns').querySelectorAll<HTMLButtonElement>('[data-period]').forEach((b) => {
    b.addEventListener('click', () => {
      sn.T = +b.dataset.period!;
      el('snRunBtns').querySelectorAll('[data-period]').forEach((x) => x.classList.toggle('on', x === b));
    });
  });
  sineReadouts();
}

/* ══════════════════════════════════════════════════════════════════════
   3 · WHAT MATCHES
   ══════════════════════════════════════════════════════════════════════ */

const T_WIN = 4 * Math.PI;      // seconds of graph on screen (2 periods at ω = 1)

const mt = {
  A: 5, w: 1, phiDeg: 0, t: 0, playing: true, hold: 0,
  hl: 0, flash: 0, lastRev: 0,
};

function mtPhi() { return (mt.phiDeg * Math.PI) / 180; }

function setCard(n: number) {
  mt.hl = n;
  el('mtCards').querySelectorAll<HTMLElement>('.sh-card').forEach((c) => {
    c.classList.toggle('on', +c.dataset.card! === n);
  });
}

function matchReadouts() {
  const T = TAU / mt.w;
  const revs = Math.floor((mt.w * mt.t) / TAU + 1e-6);
  setText('mtT', `${T.toFixed(2)} s`);
  setText('mtRev', `${revs}`);
  setText('mtOsc', `${revs}`);
  setText('mtX0', `${sgn(mt.A * Math.sin(mtPhi()), 2)} cm`);
  const ph = piFrac(mt.phiDeg);
  const inside = ph === '0'
    ? `${mt.w.toFixed(1)}\\,t`
    : `${mt.w.toFixed(1)}\\,t ${ph.startsWith('-') ? '-' : '+'} ${ph.replace(/^-/, '')}`;
  tex('mtWork', String.raw`x = A\sin(\omega t + \varphi)
    \;=\; \mathbf{${mt.A.toFixed(1)}\,\sin\!\left(${inside}\right)}\ \text{cm}
    \qquad T = \frac{2\pi}{\omega} = \frac{2\pi}{${mt.w.toFixed(1)}} = ${T.toFixed(2)}\ \text{s}`);
}

let mtReadoutClock = 0;
const matchSketch = (p: p5) => {
  const holder = el('shMatchCanvas');
  p.setup = () => {
    p.createCanvas(holder.clientWidth, waveH(holder.clientWidth));
    p.pixelDensity(Math.min(2, window.devicePixelRatio || 1));
  };
  p.windowResized = () => { p.resizeCanvas(holder.clientWidth, waveH(holder.clientWidth)); };

  p.draw = () => {
    const d = dt(p);
    if (mt.playing) {
      if (mt.t >= T_WIN) {
        mt.hold += d;
        if (mt.hold > 1.2) { mt.t = 0; mt.hold = 0; mt.lastRev = 0; }
      } else {
        mt.t = Math.min(T_WIN, mt.t + d);
      }
    }
    const revs = Math.floor((mt.w * mt.t) / TAU + 1e-6);
    if (revs > mt.lastRev) { mt.flash = 1; }
    mt.lastRev = revs;
    mt.flash = Math.max(0, mt.flash - d * 1.4);

    p.background('#fff');
    const L = waveGeo(p);
    const R = (mt.A / 8) * L.Rmax;
    const g: Geo = { cx: L.cx, cy: L.cy, R, Rmax: L.Rmax, axisY: L.axisY };
    const phi = mtPhi();
    const th = mt.w * mt.t + phi;
    const gw = L.gx1 - L.gx0 - 10;
    const px = (t: number) => L.gx0 + (t / T_WIN) * gw;
    const py = (t: number) => L.gy - R * Math.sin(mt.w * t + phi);

    const ticks = [];
    for (let s = 2; s <= 12; s += 2) ticks.push({ x: px(s), lab: `${s} s` });
    graphAxes(p, L.gx0, L.gx1, L.gy, R, ticks, mt.hl === 1);

    /* full curve preview, then the part drawn so far */
    dashed(p, true, [3, 7]);
    curve(p, (t) => [px(t), py(t)], 0, T_WIN, rgba(C.coral, 0.35), 2, 400);
    dashed(p, false);
    curve(p, (t) => [px(t), py(t)], 0, mt.t, C.coral, 4, Math.max(8, Math.round(mt.t * 40)));

    /* period bracket: one oscillation */
    {
      const T = TAU / mt.w;
      let t0 = ((-phi % TAU + TAU) % TAU) / mt.w;   // first upward zero crossing
      if (t0 + T > T_WIN) t0 = 0;
      const t1 = Math.min(T_WIN, t0 + T);
      const x0 = px(t0), x1 = px(t1);
      const y = L.gy - L.Rmax - 50;
      const on = mt.hl === 4 || mt.flash > 0;
      const col = on ? C.dark : rgba(C.dark, 0.7);
      p.stroke(col); p.strokeWeight(on ? 3.5 : 2);
      p.line(x0, y, x1, y);
      p.line(x0, y - 8, x0, y + 8);
      p.line(x1, y - 8, x1, y + 8);
      p.stroke(rgba(C.dark, 0.25)); p.strokeWeight(1.2); dashed(p, true, [4, 5]);
      p.line(x0, y + 8, x0, L.gy); p.line(x1, y + 8, x1, L.gy);
      dashed(p, false);
      txt(p, `one oscillation: T = 2π/ω = ${T.toFixed(2)} s`, (x0 + x1) / 2, y - 16, { size: on ? 16 : 14, align: 'center', col: C.dark });
    }

    /* amplitude marker */
    {
      const ax = L.gx1 - 4;
      const col = mt.hl === 1 ? C.accent : rgba(C.accent, 0.65);
      arrow(p, ax, L.gy, ax, L.gy - R, col, mt.hl === 1 ? 3.5 : 2, 11);
    }

    /* x at t = 0 */
    {
      const x = px(0), y = py(0);
      const on = mt.hl === 3;
      p.stroke('#fff'); p.strokeWeight(2.5); p.fill(on ? C.coral : rgba(C.coral, 0.8));
      p.circle(x, y, on ? 18 : 13);
      if (on || Math.abs(phi) > 1e-6) {
        txt(p, 'x₀ = A sin φ', x + 34, y + (y <= L.gy ? -20 : 20), { size: 14, col: C.coral });
      }
    }

    /* pen */
    {
      const x = px(mt.t), y = py(mt.t);
      p.stroke(C.amber); p.strokeWeight(6); p.strokeCap(p.SQUARE);
      p.line(x, L.gy, x, y);
      p.strokeCap(p.ROUND);
      p.stroke('#fff'); p.strokeWeight(3); p.fill(C.dark);
      p.circle(x, y, 17);
    }

    drawRef(p, g, th, { phi, hlRadius: mt.hl === 1, hlOmega: mt.hl === 2, hlPhase: mt.hl === 3 });

    /* flash a ring when the ball completes a revolution */
    if (mt.flash > 0) {
      p.noFill(); p.stroke(rgba(C.dark, mt.flash * 0.8)); p.strokeWeight(4);
      p.circle(L.cx, L.cy, 2 * R + 40 * (1 - mt.flash) + 10);
      txt(p, '1 revolution = 1 oscillation', L.cx, L.cy + R + 30 - 0, { size: 15, col: rgba(C.dark, mt.flash), align: 'center' });
    }

    /* card captions on the canvas */
    if (mt.hl === 2) {
      txt(p, `ω = ${mt.w.toFixed(1)} rad/s: faster ball, squeezed waves`, L.gx0, 34, { size: 16, col: '#b45309' });
    } else if (mt.hl === 1) {
      txt(p, `radius = amplitude = ${mt.A.toFixed(1)} cm`, L.gx0, 34, { size: 16, col: C.accent });
    } else if (mt.hl === 3) {
      txt(p, `starts ${mt.phiDeg}° from the top: the wave starts at x₀ = A sin φ`, L.gx0, 34, { size: 16, col: C.coral });
    } else if (mt.hl === 4) {
      txt(p, 'every turn of the ball is one full wave', L.gx0, 34, { size: 16, col: C.dark });
    }

    mtReadoutClock += d;
    if (mtReadoutClock > 0.08) { mtReadoutClock = 0; matchReadouts(); }
  };
};

function setMtPlaying(on: boolean) {
  mt.playing = on;
  el('mtPlay').textContent = on ? '❚❚ Pause' : '▶ Play';
}

function matchWire() {
  el('mtPlay').addEventListener('click', () => setMtPlaying(!mt.playing));
  el('mtReset').addEventListener('click', () => { mt.t = 0; mt.hold = 0; mt.lastRev = 0; setMtPlaying(true); });
  slider('mtA').addEventListener('input', () => {
    mt.A = +slider('mtA').value;
    setText('mtAVal', `${mt.A.toFixed(1)} cm`);
    setCard(1); matchReadouts();
  });
  slider('mtW').addEventListener('input', () => {
    mt.w = +slider('mtW').value;
    setText('mtWVal', `${mt.w.toFixed(1)} rad/s`);
    mt.lastRev = Math.floor((mt.w * mt.t) / TAU + 1e-6);
    setCard(2); matchReadouts();
  });
  slider('mtP').addEventListener('input', () => {
    mt.phiDeg = +slider('mtP').value;
    setText('mtPVal', `${mt.phiDeg}°`);
    setCard(3); matchReadouts();
  });
  el('mtCards').querySelectorAll<HTMLElement>('.sh-card').forEach((c) => {
    c.addEventListener('click', () => {
      const n = +c.dataset.card!;
      setCard(mt.hl === n ? 0 : n);
      if (n === 4 && mt.hl === 4) { mt.t = 0; mt.hold = 0; mt.lastRev = 0; setMtPlaying(true); }
    });
  });
  matchReadouts();
}

/* ══════════════════════════════════════════════════════════════════════
   registry + boot
   ══════════════════════════════════════════════════════════════════════ */

let shadowInst: p5 | null = null, sineInst: p5 | null = null, matchInst: p5 | null = null;

function mount(inst: p5 | null, sk: (p: p5) => void, holderId: string): p5 {
  if (inst) { inst.windowResized?.(); return inst; }
  return new p5(sk, el(holderId));
}

(window as any).SCREEN_INIT = {
  shadow: () => { shadowInst = mount(shadowInst, shadowSketch, 'shShadowCanvas'); },
  sine: () => { sineInst = mount(sineInst, sineSketch, 'shSineCanvas'); },
  match: () => { matchInst = mount(matchInst, matchSketch, 'shMatchCanvas'); },
};

shadowWire();
sineWire();
matchWire();
