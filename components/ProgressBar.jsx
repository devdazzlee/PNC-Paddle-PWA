'use client';
import { useEffect, useRef } from 'react';

export default function ProgressBar() {
  const ref = useRef(null);
  useEffect(() => {
    const f = () => {
      const H = document.documentElement.scrollHeight - innerHeight;
      ref.current.style.width = (H > 0 ? (scrollY / H) * 100 : 0) + '%';
    };
    f();
    addEventListener('scroll', f, { passive: true });
    addEventListener('resize', f);
    return () => { removeEventListener('scroll', f); removeEventListener('resize', f); };
  }, []);
  return <div id="bar" ref={ref} />;
}
