export const dynamic = 'force-dynamic';

type Signal = { id: string; event: string; member: boolean; source: string };
type Recorder = { insight(signal: Signal, headers: Headers): number };
const sources = new Set(['Google', 'Instagram', 'YouTube', 'Facebook', 'Other', 'Direct', 'Internal']);
const events = new Set(['visit', 'story', 'practice', 'signup', 'active']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function valid(value: Signal) {
  return value && Object.keys(value).length === 4 &&
    typeof value.id === 'string' && uuid.test(value.id) &&
    events.has(value.event) && sources.has(value.source) &&
    typeof value.member === 'boolean' && (value.event !== 'signup' || value.member);
}

function empty(status: number) {
  return new Response(null, { status, headers: { 'cache-control': 'private, no-store' } });
}

// Only browser-generated, same-origin JSON. Never accept free text, paths,
// account identifiers or client timestamps. Signals confer no privileges.
export async function POST(request: Request) {
  const h = request.headers;
  const origin = h.get('origin');
  if ((origin !== 'https://leselaut.com' && origin !== 'https://www.leselaut.com') ||
      origin !== 'https://' + h.get('host') ||
      (h.has('sec-fetch-site') && h.get('sec-fetch-site') !== 'same-origin') ||
      h.get('dnt') === '1' || h.get('sec-gpc') === '1') return empty(403);
  if (h.get('content-type') !== 'application/json') return empty(415);
  if (Number(h.get('content-length')) > 256) return empty(413);
  const reader = request.body?.getReader();
  if (!reader) return empty(400);
  let signal: Signal;
  try {
    const bytes = new Uint8Array(256);
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > bytes.length) {
        void reader.cancel().catch(() => {});
        return empty(413);
      }
      bytes.set(value, size);
      size += value.length;
    }
    signal = JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)));
    if (!valid(signal)) return empty(400);
  } catch { return empty(400); }

  const recorder = (globalThis as { __leselautTraffic?: Recorder }).__leselautTraffic;
  try { return empty(recorder?.insight(signal, h) ?? 503); }
  catch { return empty(503); }
}
