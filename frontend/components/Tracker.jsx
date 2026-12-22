'use client';
import { useEffect, useRef } from 'react';
import { COURT1, point } from '@/lib/matches';

const COURT1_NAMES = COURT1.n;

// Top down match tracker for Court 1. The rally is simulated and each finished rally scores a point on the scoreboard.
export default function Tracker() {
  const box = useRef(null), cv = useRef(null), trl = useRef(null), trs = useRef(null);
  useEffect(() => {
    const el = box.current, c = cv.current, g = c.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ff = getComputedStyle(document.body).fontFamily;
    let W = 10, H = 10, dp = 1, vis = false, raf = 0;
    const rs = () => {
      const r = el.getBoundingClientRect();
      dp = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(r.width, 10); H = Math.max(r.height, 10);
      c.width = Math.round(W * dp); c.height = Math.round(H * dp);
    };
    const ro = new ResizeObserver(rs); ro.observe(el); rs();
    const io = new IntersectionObserver((es) => { vis = es[0].isIntersecting; }); io.observe(el);

    const ini = (n) => { const p = n.split(' '); return p[0][0] + p[p.length - 1][0]; };
    const nm = COURT1_NAMES.join(' / ').split(' / ');
    const PL = [0, 1, 2, 3].map((i) => {
      const t = i < 2 ? 0 : 1, bx = t ? 13.2 : 6.8, by = i % 2 ? 7 : 3;
      return { t, l: ini(nm[i]), bx, by, x: bx, y: by, tx: bx, ty: by, act: 0 };
    });
    const ball = { x: 5, y: 5, h: 0 };
    let trail = [], rip = [], lns = [], bms = [];
    const S = { ph: 'wait', t: 0, n: 0, max: 6, team: 0, from: null, tgt: null, d: 1, rc: null, rv: null, msg: '', mt: 0, win: 0, serve: 0 };

    const near = (team, x, y) => {
      let b = null, bd = 1e9;
      PL.forEach((p) => { if (p.t !== team) return; const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; b = p; } });
      return b;
    };
    const shot = (h) => {
      h.act = 1; S.from = { x: h.x, y: h.y };
      const t = h.t, tx = t ? 1.5 + Math.random() * 7 : 11.5 + Math.random() * 7, ty = 1 + Math.random() * 8;
      S.tgt = { x: tx, y: ty };
      const dist = Math.hypot(tx - h.x, ty - h.y), sp = 16 + Math.random() * 10;
      S.d = Math.max(0.7, dist / sp / 0.38); S.t = 0; S.ph = 'fly';
      trs.current.textContent = Math.round(sp * 3.6); trl.current.textContent = S.n + 1;
      rip.push({ x: h.x, y: h.y, a: 0, c: '255,255,255' });
      lns.push({ x1: h.x, y1: h.y, x2: tx, y2: ty, a: 0 });
      const rv = near(1 - t, tx, ty);
      rv.tx = t ? Math.max(1, tx - 0.9) : Math.min(19, tx + 0.9); rv.ty = ty;
      S.rv = rv; S.rc = { x: rv.tx, y: rv.ty };
    };
    const upd = (dt) => {
      S.t += dt; if (S.mt > 0) S.mt -= dt;
      if (S.ph === 'wait') {
        if (S.t > 1.3) {
          S.n = 0; S.max = 4 + Math.floor(Math.random() * 6); S.team = S.serve;
          const h = PL[S.team ? 2 : 0]; ball.x = h.x; ball.y = h.y; ball.h = 0; shot(h);
        }
      } else if (S.ph === 'fly') {
        const p = Math.min(S.t / S.d, 1);
        ball.x = S.from.x + (S.tgt.x - S.from.x) * p; ball.y = S.from.y + (S.tgt.y - S.from.y) * p; ball.h = Math.sin(p * Math.PI) * 1.1;
        if (p >= 1) {
          rip.push({ x: S.tgt.x, y: S.tgt.y, a: 0, c: '228,240,74' }); bms.push({ x: S.tgt.x, y: S.tgt.y, a: 0 });
          if (S.n + 1 >= S.max) { S.ph = 'end'; S.t = 0; S.win = S.team; } else { S.ph = 'run'; S.t = 0; }
        }
      } else if (S.ph === 'run') {
        const q = Math.min(S.t / 0.6, 1);
        ball.x = S.tgt.x + (S.rc.x - S.tgt.x) * q; ball.y = S.tgt.y + (S.rc.y - S.tgt.y) * q; ball.h = Math.sin(q * Math.PI) * 0.45;
        if (q >= 1) { S.n++; S.team = 1 - S.team; shot(S.rv); }
      } else if (S.ph === 'end') {
        const e = Math.min(S.t / 0.7, 1);
        ball.x = Math.max(0.6, Math.min(19.4, S.tgt.x + (S.team ? -1.3 : 1.3) * e)); ball.h = Math.sin(Math.min(e * 1.6, 1) * Math.PI) * 0.35;
        if (S.t > 0.8) {
          const w = S.win; S.msg = 'Point ' + COURT1_NAMES[w]; S.mt = 2.4;
          point(0, w); S.serve = 1 - S.serve; S.ph = 'wait'; S.t = -1.2;
        }
      }
      PL.forEach((p) => {
        if (p.act > 0) p.act = Math.max(0, p.act - dt * 1.8);
        const mv = p === S.rv && (S.ph === 'fly' || S.ph === 'run' || S.ph === 'end');
        if (!mv) { p.tx = p.bx + (ball.x - 10) * 0.1; p.ty = p.by + (ball.y - 5) * 0.35; }
        const k = Math.min(1, dt * (mv ? 6 : 2.2)); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k;
      });
      trail.push({ x: ball.x, y: ball.y, h: ball.h }); if (trail.length > 22) trail.shift();
      rip = rip.filter((r) => (r.a += dt) <= 0.9);
      bms = bms.filter((b) => (b.a += dt) <= 3);
      lns = lns.filter((l) => (l.a += dt) <= 2);
    };
    const draw = () => {
      g.setTransform(dp, 0, 0, dp, 0, 0); g.clearRect(0, 0, W, H);
      const s = Math.min((W - 64) / 20, (H - 132) / 10), ox = (W - 20 * s) / 2, oy = (H - 10 * s) / 2 - 22;
      const X = (x) => ox + x * s, Y = (y) => oy + y * s;
      const gr = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W * 0.65); gr.addColorStop(0, '#13307c'); gr.addColorStop(1, '#050913');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const cg = g.createLinearGradient(ox, oy, ox + 20 * s, oy + 10 * s); cg.addColorStop(0, '#2459e3'); cg.addColorStop(1, '#15369a');
      g.fillStyle = cg; g.fillRect(ox, oy, 20 * s, 10 * s);
      g.fillStyle = 'rgba(228,240,74,.07)'; g.fillRect(ox, oy, 10 * s, 10 * s);
      g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(X(10), oy, 10 * s, 10 * s);
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.strokeRect(ox, oy, 20 * s, 10 * s);
      g.lineWidth = 1.4; g.beginPath();
      g.moveTo(X(3.05), oy); g.lineTo(X(3.05), Y(10)); g.moveTo(X(16.95), oy); g.lineTo(X(16.95), Y(10)); g.moveTo(X(3.05), Y(5)); g.lineTo(X(16.95), Y(5)); g.stroke();
      g.setLineDash([5, 4]); g.lineWidth = 3; g.beginPath(); g.moveTo(X(10), oy - 9); g.lineTo(X(10), Y(10) + 9); g.stroke(); g.setLineDash([]);
      lns.forEach((l) => { g.strokeStyle = 'rgba(228,240,74,' + 0.55 * (1 - l.a / 2) + ')'; g.lineWidth = 1.5; g.setLineDash([4, 5]); g.beginPath(); g.moveTo(X(l.x1), Y(l.y1)); g.lineTo(X(l.x2), Y(l.y2)); g.stroke(); g.setLineDash([]); });
      bms.forEach((b) => { g.fillStyle = 'rgba(228,240,74,' + 0.5 * (1 - b.a / 3) + ')'; g.beginPath(); g.arc(X(b.x), Y(b.y), 4, 0, 7); g.fill(); });
      trail.forEach((t, i) => { g.fillStyle = 'rgba(228,240,74,' + (i / trail.length) * 0.5 + ')'; g.beginPath(); g.arc(X(t.x), Y(t.y) - t.h * 16, 1.5 + (i / trail.length) * 3, 0, 7); g.fill(); });
      rip.forEach((r) => { g.strokeStyle = 'rgba(' + r.c + ',' + (1 - r.a / 0.9) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(X(r.x), Y(r.y), 6 + r.a * 34, 0, 7); g.stroke(); });
      const pr = Math.max(10, s * 0.6); g.textAlign = 'center'; g.textBaseline = 'middle';
      PL.forEach((p) => {
        if (p.act > 0) { g.strokeStyle = 'rgba(255,255,255,' + p.act + ')'; g.lineWidth = 2; g.beginPath(); g.arc(X(p.x), Y(p.y), pr + 4 + (1 - p.act) * 10, 0, 7); g.stroke(); }
        g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(X(p.x), Y(p.y) + pr * 0.7, pr, pr * 0.4, 0, 0, 7); g.fill();
        g.fillStyle = p.t ? '#eef3ff' : '#e4f04a'; g.beginPath(); g.arc(X(p.x), Y(p.y), pr, 0, 7); g.fill();
        g.fillStyle = '#050913'; g.font = '700 ' + Math.round(pr * 0.95) + 'px ' + ff; g.fillText(p.l, X(p.x), Y(p.y) + 1);
      });
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(X(ball.x), Y(ball.y) + 2, 4.5, 2.4, 0, 0, 7); g.fill();
      g.fillStyle = '#e4f04a'; g.shadowColor = '#e4f04a'; g.shadowBlur = 12; g.beginPath(); g.arc(X(ball.x), Y(ball.y) - ball.h * 16, 5 + ball.h * 3, 0, 7); g.fill(); g.shadowBlur = 0;
      if (S.mt > 0) {
        g.font = '700 16px ' + ff; const w = g.measureText(S.msg).width + 36;
        g.globalAlpha = Math.min(1, S.mt); g.fillStyle = 'rgba(5,9,19,.88)'; g.fillRect(W / 2 - w / 2, Y(5) - 18, w, 36);
        g.fillStyle = '#e4f04a'; g.fillText(S.msg, W / 2, Y(5) + 1); g.globalAlpha = 1;
      }
    };
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      if (vis) { if (!reduce) upd(dt); draw(); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, []);

  return (
    <div className="cm tk" ref={box} aria-hidden="true">
      <canvas ref={cv} />
      <span className="tg">COURT 1 TRACKER</span>
      <span className="lv">Live</span>
      <div className="ts"><span>Rally <b ref={trl} /> shots</span><span>Last shot <b ref={trs} /> km/h</span></div>
      <div className="cp"><b>Match tracker</b><small>Every shot on Court 1, tracked as it happens.</small></div>
    </div>
  );
}
