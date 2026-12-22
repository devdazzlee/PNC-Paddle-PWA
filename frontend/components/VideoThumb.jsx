'use client';
import { useState } from 'react';

// Click to load: the video only starts after a click, so it never slows the page.
export default function VideoThumb({ title, embedUrl, src, poster }) {
  const [on, setOn] = useState(false);
  const playable = Boolean(embedUrl || src);
  if (on && embedUrl) return <div className="vt"><iframe src={embedUrl + (embedUrl.includes('?') ? '&' : '?') + 'autoplay=1'} title={title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen /></div>;
  if (on && src) return <div className="vt"><video src={src} poster={poster} title={title} controls autoPlay playsInline /></div>;
  return (
    <button className="vt" onClick={() => playable && setOn(true)} disabled={!playable} aria-label={playable ? `Play video: ${title}` : `Video coming soon: ${title}`}>
      {poster && <img src={poster} alt="" />}
      <span className="pl" aria-hidden="true" />
    </button>
  );
}
