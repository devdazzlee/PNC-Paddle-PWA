'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { SITE } from '@/lib/site';

const Tracker = dynamic(() => import('./Tracker'), { ssr: false });

// Decorative top view tracker. Loaded only for visitors with animation on, so crawlers and slow devices skip it.
export default function LiveVisual() {
  const [on, setOn] = useState(false);
  useEffect(() => { if (SITE.liveDemo && document.documentElement.classList.contains('anim')) setOn(true); }, []);
  return on ? <Tracker /> : null;
}
