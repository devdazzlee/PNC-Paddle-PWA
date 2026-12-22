'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import Dots from './Dots';
import ProgressBar from './ProgressBar';

const Scene = dynamic(() => import('./Scene'), { ssr: false });

// Progressive enhancement. The page is complete HTML first. This adds the intro, reveals and the 3D court on top.
export default function Enhance() {
  const [anim, setAnim] = useState(false);
  const [d3, setD3] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    if (!html.classList.contains('anim')) return;
    setAnim(true);
    const intro = document.getElementById('intro'), pc = document.getElementById('pc'), pt = document.getElementById('pt');
    const MIN = 1500, t00 = performance.now();
    let fonts = false, shown = 0, done = false, raf = 0;
    const timers = [];
    html.style.overflow = 'hidden';
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { fonts = true; });
    // split headings into masked words (done while the intro covers the page)
    document.querySelectorAll('[data-split]').forEach((h) => {
      const words = h.textContent.trim().split(/\s+/);
      h.textContent = '';
      words.forEach((wd, i) => {
        const m = document.createElement('span'), s = document.createElement('span');
        m.className = 'mk'; s.textContent = wd; s.style.setProperty('--i', i); m.appendChild(s);
        h.appendChild(m); if (i < words.length - 1) h.appendChild(document.createTextNode(' '));
      });
    });
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    const open = () => {
      if (done) return;
      done = true;
      intro.style.setProperty('--p', 100); pc.textContent = 100; pt.textContent = 'Ready';
      intro.classList.add('o'); html.style.overflow = '';
      timers.push(setTimeout(() => document.querySelectorAll('.rv,[data-split]').forEach((el) => io.observe(el)), 500));
      timers.push(setTimeout(() => intro.classList.add('x'), 1700));
    };
    const tick = () => {
      const e = performance.now() - t00, tp = Math.min(e / MIN, 1), tg = (1 - Math.pow(1 - tp, 2.2)) * (fonts ? 100 : 92);
      shown += (tg - shown) * 0.14;
      intro.style.setProperty('--p', shown.toFixed(1)); pc.textContent = Math.round(shown);
      pt.textContent = shown < 35 ? 'Building the court' : shown < 75 ? 'Marking the lines' : shown < 99 ? 'Warming up' : 'Ready';
      if ((fonts && e >= MIN && shown > 99) || e > 4000) { open(); return; }
      raf = requestAnimationFrame(tick);
    };
    tick();
    // 3D court loads after first paint, only when allowed
    if (html.classList.contains('fx3d')) {
      const go = () => setD3(true);
      if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 2000 }); else timers.push(setTimeout(go, 800));
    }
    return () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); io.disconnect(); html.style.overflow = ''; };
  }, []);
  return (
    <>
      {d3 && <Scene onFrame={() => { const c = document.getElementById('gl'); if (c) c.classList.add('on'); }} />}
      {anim && <><ProgressBar /><Dots /></>}
    </>
  );
}
