import { backend } from '@/lib/authProxy';

export async function GET(_req, { params }) {
  const { file } = await params;
  const response = await fetch(`${backend}/uploads/${encodeURIComponent(file)}`, { cache: 'no-store' });
  if (!response.ok) {
    return new Response('Not found', { status: response.status });
  }
  const buffer = await response.arrayBuffer();
  return new Response(buffer, {
    status: 200,
    headers: {
      'Content-Type': response.headers.get('content-type') || 'image/jpeg',
      'Cache-Control': 'private, max-age=3600',
    },
  });
}
