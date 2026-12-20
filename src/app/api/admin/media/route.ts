import { NextResponse } from "next/server";
import { d1Raw, db } from "@/db";
import { images, mediaFiles } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { describeError, ensureSchema } from "@/lib/data";
import { inferMimeTypeFromName } from "@/lib/media-embed";

export const dynamic = "force-dynamic";

const MAX_BYTES_BY_KIND: Record<"image" | "audio" | "video", number> = {
  image: 20 * 1024 * 1024, // 20 Mo max pour toutes versions et dimensions d'image
  audio: 40 * 1024 * 1024, // 40 Mo max pour MP3, WAV, M4A/MP4, OGG, FLAC...
  video: 50 * 1024 * 1024, // 50 Mo max pour fichiers vidéo directs
};

const MAX_CHUNK_B64_LENGTH = 700_000;

async function guard() {
  try {
    await requireAdmin();
    await ensureSchema();
    return null;
  } catch (error) {
    const message = describeError(error);
    return NextResponse.json(
      { ok: false, error: message === "unauthorized" ? "Non autorisé." : message },
      { status: message === "unauthorized" ? 401 : 503 },
    );
  }
}

export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const rawKind = String(body?.kind ?? "").trim();
  if (rawKind !== "image" && rawKind !== "audio" && rawKind !== "video") {
    return NextResponse.json({ ok: false, error: "Type de média invalide." }, { status: 400 });
  }

  const fileName = String(body?.fileName ?? "").trim().slice(0, 220);
  const title = String(body?.title ?? "").trim().slice(0, 200) || fileName.replace(/\.[^.]+$/, "");
  const caption = String(body?.caption ?? "").trim().slice(0, 300);
  const mimeType = inferMimeTypeFromName(fileName, String(body?.mimeType ?? ""), rawKind);
  const byteSize = Number(body?.byteSize ?? 0);
  const chunkCount = Number(body?.chunkCount ?? 0);

  if (!Number.isFinite(byteSize) || byteSize <= 0 || byteSize > MAX_BYTES_BY_KIND[rawKind]) {
    const maxMb = Math.round(MAX_BYTES_BY_KIND[rawKind] / (1024 * 1024));
    return NextResponse.json(
      { ok: false, error: `Taille du fichier invalide ou supérieure à la limite (${maxMb} Mo).` },
      { status: 400 },
    );
  }
  if (!Number.isInteger(chunkCount) || chunkCount < 1 || chunkCount > 300) {
    return NextResponse.json({ ok: false, error: "Découpage du fichier invalide." }, { status: 400 });
  }

  const width =
    body?.width != null && Number.isFinite(Number(body.width)) ? Math.round(Number(body.width)) : null;
  const height =
    body?.height != null && Number.isFinite(Number(body.height))
      ? Math.round(Number(body.height))
      : null;
  const durationSec =
    body?.durationSec != null && Number.isFinite(Number(body.durationSec))
      ? Math.round(Number(body.durationSec))
      : null;

  const id = `med-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const url = `/api/media/${id}`;

  await db.insert(mediaFiles).values({
    id,
    kind: rawKind,
    mimeType,
    fileName,
    byteSize,
    chunkCount,
    width,
    height,
    durationSec,
  });

  // Indexer aussi chaque image téléversée dans la table dédiée `images` de Cloudflare D1
  if (rawKind === "image") {
    await db
      .insert(images)
      .values({
        id,
        title,
        caption,
        fileName,
        mimeType,
        url,
        width,
        height,
        byteSize,
      })
      .onConflictDoNothing();
  }

  return NextResponse.json({
    ok: true,
    id,
    url,
    mimeType,
  });
}

export async function PUT(request: Request) {
  const denied = await guard();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const mediaId = String(body?.mediaId ?? "").trim();
  const chunkIndex = Number(body?.chunkIndex ?? -1);
  const dataB64 = String(body?.dataB64 ?? "").trim();

  if (!/^med-[a-z0-9-]+$/i.test(mediaId)) {
    return NextResponse.json({ ok: false, error: "Identifiant média invalide." }, { status: 400 });
  }
  if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex > 300) {
    return NextResponse.json({ ok: false, error: "Index de bloc invalide." }, { status: 400 });
  }
  if (!dataB64 || dataB64.length > MAX_CHUNK_B64_LENGTH) {
    return NextResponse.json({ ok: false, error: "Bloc de données invalide." }, { status: 400 });
  }

  await d1Raw(
    "INSERT INTO `media_chunks` (`media_id`, `chunk_index`, `data_b64`) VALUES (?, ?, ?) ON CONFLICT(`media_id`, `chunk_index`) DO UPDATE SET `data_b64` = excluded.`data_b64`",
    [mediaId, chunkIndex, dataB64],
  );

  return NextResponse.json({ ok: true, chunkIndex });
}
