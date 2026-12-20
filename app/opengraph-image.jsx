import { ImageResponse } from 'next/og';

export const alt = 'PNC Padel: padel tournaments in Karachi';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: 'linear-gradient(135deg,#0d1c4a,#050913)', color: '#eef3ff' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 40, fontWeight: 800, letterSpacing: 4 }}>
          <div style={{ width: 34, height: 34, borderRadius: 34, background: '#e4f04a' }} />PNC PADEL
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontSize: 92, fontWeight: 800, lineHeight: 1 }}>Padel tournaments in Karachi</div>
          <div style={{ fontSize: 36, color: '#b9c4e0' }}>Live scores. Upcoming events. Results and winners.</div>
        </div>
      </div>
    ),
    size,
  );
}
