import { and, asc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { mediaChunks, mediaFiles } from "@/db/schema";
import { ensureSchema } from "@/lib/data";
import { CHUNK_RAW_BYTES } from "@/lib/media-embed";

export const dynamic = "force-dynamic";

function baseHeaders(mimeType: string, totalBytes: number): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": mimeType || "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
  };
  if (mimeType.toLowerCase().includes("svg")) {
    headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
  }
  if (totalBytes > 0) {
    headers["Content-Length"] = String(totalBytes);
  }
  return headers;
}

export async function HEAD(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    await ensureSchema();
    const rows = await db.select().from(mediaFiles).where(eq(mediaFiles.id, id)).limit(1);
    const meta = rows[0];
    if (!meta) return new Response(null, { status: 404 });
    return new Response(null, {
      status: 200,
      headers: baseHeaders(meta.mimeType, meta.byteSize),
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    await ensureSchema();
    const rows = await db.select().from(mediaFiles).where(eq(mediaFiles.id, id)).limit(1);
    const meta = rows[0];
    if (!meta) {
      return new Response("Média introuvable.", { status: 404 });
    }

    const totalSize = meta.byteSize;
    const rangeHeader = request.headers.get("range");

    // Prise en charge HTTP Range (206 Partial Content) indispensable pour audio MP3/WAV/M4A et vidéo MP4/WebM/MOV
    if (rangeHeader && totalSize > 0 && /^bytes=\d*-\d*$/i.test(rangeHeader.trim())) {
      const [startStr, endStr] = rangeHeader.trim().replace(/^bytes=/i, "").split("-");
      let start = startStr ? parseInt(startStr, 10) : 0;
      const maxWindow = 4 * CHUNK_RAW_BYTES; // 1,5 Mo par tranche HTTP
      let end = endStr
        ? parseInt(endStr, 10)
        : Math.min(totalSize - 1, start + maxWindow - 1);

      if (!startStr && endStr) {
        const suffixLen = parseInt(endStr, 10);
        start = Math.max(0, totalSize - suffixLen);
        end = totalSize - 1;
      }

      if (Number.isNaN(start) || Number.isNaN(end) || start >= totalSize || start < 0 || end < start) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${totalSize}` },
        });
      }

      end = Math.min(end, totalSize - 1, start + maxWindow - 1);
      const firstChunk = Math.floor(start / CHUNK_RAW_BYTES);
      const lastChunk = Math.floor(end / CHUNK_RAW_BYTES);

      const chunkRows = await db
        .select({ chunkIndex: mediaChunks.chunkIndex, dataB64: mediaChunks.dataB64 })
        .from(mediaChunks)
        .where(
          and(
            eq(mediaChunks.mediaId, id),
            gte(mediaChunks.chunkIndex, firstChunk),
            lte(mediaChunks.chunkIndex, lastChunk),
          ),
        )
        .orderBy(asc(mediaChunks.chunkIndex));

      const combined = Buffer.concat(chunkRows.map((c) => Buffer.from(c.dataB64, "base64")));
      const offsetInFirst = start - firstChunk * CHUNK_RAW_BYTES;
      const sliceLength = end - start + 1;
      const slice = combined.subarray(offsetInFirst, offsetInFirst + sliceLength);

      const headers = baseHeaders(meta.mimeType, slice.byteLength);
      headers["Content-Range"] = `bytes ${start}-${start + slice.byteLength - 1}/${totalSize}`;
      headers["Content-Length"] = String(slice.byteLength);

      return new Response(new Uint8Array(slice), { status: 206, headers });
    }

    // Lecture complète (images et petits fichiers)
    const allChunks = await db
      .select({ chunkIndex: mediaChunks.chunkIndex, dataB64: mediaChunks.dataB64 })
      .from(mediaChunks)
      .where(eq(mediaChunks.mediaId, id))
      .orderBy(asc(mediaChunks.chunkIndex));

    if (allChunks.length === 0) {
      return new Response("Contenu média incomplet.", { status: 404 });
    }

    const fullBuffer = Buffer.concat(allChunks.map((c) => Buffer.from(c.dataB64, "base64")));
    const headers = baseHeaders(meta.mimeType, fullBuffer.byteLength);
    return new Response(new Uint8Array(fullBuffer), { status: 200, headers });
  } catch {
    return new Response("Service média indisponible.", { status: 503 });
  }
}
