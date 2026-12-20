/// <reference types="vite/client" />

// Inline only in the server bundle. Emitting URLs would expose the files as static assets.
const worksheets = import.meta.glob<string>('/content/video-course/pdf/*.pdf', {
  query: '?inline',
  import: 'default',
});

export async function GET(request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  const load = worksheets[`/content/video-course/pdf/${filename}`];
  if (!load) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });

  const headers = new Headers({ 'Cache-Control': 'public, max-age=3600' });
  const dataUrl = await load();
  const bytes = Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), char => char.charCodeAt(0));
  headers.set('Content-Type', 'application/pdf');
  headers.set('Content-Length', String(bytes.byteLength));
  return new Response(request.method === 'HEAD' ? null : bytes, { headers });
}

export const HEAD = GET;
