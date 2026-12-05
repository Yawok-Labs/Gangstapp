import { findCharacter, hip412Metadata } from "@gangstapp/collection";

/**
 * HIP-412 metadata of an Agent Card character, referenced by the on-chain
 * metadata of every serial (`/nft/metadata/<character>.json`). Image URLs are
 * absolute: built from PUBLIC_WEB_ORIGIN when set (production), otherwise from
 * the request origin (local and preview deployments).
 */
function publicOrigin(request: Request): string {
  const configured = process.env.PUBLIC_WEB_ORIGIN?.trim();
  return configured ? new URL(configured).origin : new URL(request.url).origin;
}

export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const id = file.endsWith(".json") ? file.slice(0, -".json".length) : undefined;
  const character = id ? findCharacter(id) : undefined;
  if (!character) {
    return Response.json({ error: "unknown character" }, { status: 404 });
  }
  return Response.json(hip412Metadata(character, publicOrigin(request)), {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300, s-maxage=3600",
    },
  });
}
