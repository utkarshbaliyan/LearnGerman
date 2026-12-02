import registry from '@/content/books/compatible/media-registry.json';
import { compatibleBookMediaResponse } from '@/app/lib/compatible-book-media.mjs';
import { getBindings } from '@/platform-bindings';

async function respond(request: Request, { params }: { params: Promise<{ asset: string }> }) {
  const env = await getBindings();
  return compatibleBookMediaResponse(request, (await params).asset, {
    bucket: (env as unknown as { BUCKET?: R2Bucket }).BUCKET,
    registry,
  });
}

export const GET = respond;
export const HEAD = respond;
