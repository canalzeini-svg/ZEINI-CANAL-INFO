import { NextResponse } from "next/server";
import { d1Raw, db } from "@/db";
import { articles, mediaFiles } from "@/db/schema";
import { describeError, ensureSchema } from "@/lib/data";
import { inferMimeTypeFromName } from "@/lib/media-embed";

export const dynamic = "force-dynamic";

const MAX_PUBLIC_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_CHUNK_B64_LENGTH = 700_000;

/**
 * Espace de rédaction public : un visiteur peut proposer un article complet
 * (photo + chapeau + détails écrits). L'article est créé avec le statut
 * « pending » et apparaît immédiatement dans /admin > Articles à valider.
 */
export async function POST(request: Request) {
  try {
    await ensureSchema();
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: `Service momentanément indisponible : ${describeError(error)}` },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const action = String(body?.action ?? "submit");

  try {
    if (action === "init") {
      const fileName = String(body?.fileName ?? "").trim().slice(0, 200);
      const mimeType = inferMimeTypeFromName(fileName, String(body?.mimeType ?? ""), "image");
      const byteSize = Number(body?.byteSize ?? 0);
      const chunkCount = Number(body?.chunkCount ?? 0);
      if (!Number.isFinite(byteSize) || byteSize <= 0 || byteSize > MAX_PUBLIC_IMAGE_BYTES) {
        return NextResponse.json({ ok: false, error: "Photo invalide ou supérieure à 4 Mo." }, { status: 400 });
      }
      if (!Number.isInteger(chunkCount) || chunkCount < 1 || chunkCount > 40) {
        return NextResponse.json({ ok: false, error: "Découpage du fichier invalide." }, { status: 400 });
      }
      const id = `med-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      await db.insert(mediaFiles).values({ id, kind: "image", mimeType, fileName, byteSize, chunkCount });
      return NextResponse.json({ ok: true, id, url: `/api/media/${id}`, mimeType });
    }

    const title = String(body?.title ?? "").trim().slice(0, 220);
    const subtitle = String(body?.subtitle ?? "").trim().slice(0, 600);
    const content = String(body?.content ?? "").trim().slice(0, 20000);
    const image = String(body?.image ?? "").trim();
    const name = String(body?.name ?? "").trim().slice(0, 120);
    const location = String(body?.location ?? "").trim().slice(0, 120);

    if (!title || !subtitle || content.length < 10 || !image) {
      return NextResponse.json(
        { ok: false, error: "Pour proposer un article : le titre, le chapeau, la photo et les détails écrits sont obligatoires." },
        { status: 400 },
      );
    }

    const paragraphs = content.split(/\n+/).map((line) => line.trim()).filter(Boolean);
    const words = `${subtitle} ${content}`.trim().split(/\s+/).filter(Boolean).length;
    const id = `art-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    await db.insert(articles).values({
      id,
      title,
      subtitle,
      rubric: "Société & Nation",
      author: name ? `${name} (lecteur)` : "Lecteur ZEINI CANAL INFO",
      location: location || "Kidal",
      publishedAt: "À l'instant",
      publishedOrder: 1,
      readTime: `${Math.max(1, Math.ceil(words / 190))} min de lecture`,
      featured: false,
      image,
      imageCaption: name ? `Photo : ${name}` : "",
      content: paragraphs,
      tags: ["Lecteurs"],
      status: "pending",
      typeId: null,
    });

    return NextResponse.json({
      ok: true,
      id,
      message: "Votre article a été transmis : il est maintenant visible dans « Articles à valider » de l'administration.",
    });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Envoi impossible : ${describeError(error)}` }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  try {
    await ensureSchema();
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Service momentanément indisponible : ${describeError(error)}` }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const mediaId = String(body?.mediaId ?? "").trim();
  const chunkIndex = Number(body?.chunkIndex ?? -1);
  const dataB64 = String(body?.dataB64 ?? "").trim();
  if (!/^med-[a-z0-9-]+$/i.test(mediaId) || !Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex > 40 || !dataB64 || dataB64.length > MAX_CHUNK_B64_LENGTH) {
    return NextResponse.json({ ok: false, error: "Données invalides." }, { status: 400 });
  }
  try {
    await d1Raw(
      "INSERT INTO `media_chunks` (`media_id`, `chunk_index`, `data_b64`) VALUES (?, ?, ?) ON CONFLICT(`media_id`, `chunk_index`) DO UPDATE SET `data_b64` = excluded.`data_b64`",
      [mediaId, chunkIndex, dataB64],
    );
    return NextResponse.json({ ok: true, chunkIndex });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Envoi impossible : ${describeError(error)}` }, { status: 503 });
  }
}
