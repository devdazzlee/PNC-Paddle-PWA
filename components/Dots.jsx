'use client';
import { useEffect, useState } from 'react';

const ITEMS = [['top', 'Start'], ['live', 'Live scores'], ['events', 'Events'], ['highlights', 'Highlights'], ['tournaments', 'Past tournaments'], ['winners', 'Winners'], ['about', 'About']];

export default function Dots() {
  const [on, setOn] = useState(0);
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) setOn(ITEMS.findIndex(([id]) => id === e.target.id));
    }), { rootMargin: '-45% 0px -45% 0px' });
    ITEMS.forEach(([id]) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);
  return (
    <div id="dots" aria-label="Sections">
      {ITEMS.map(([id, label], i) => <a key={id} href={'#' + id} aria-label={label} className={i === on ? 'on' : ''} />)}
    </div>
  );
}
