import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { images, mediaChunks, mediaFiles } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { describeError, ensureSchema } from "@/lib/data";

export const dynamic = "force-dynamic";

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

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Non autorisé." }, { status: 401 });
  }
  try {
    await ensureSchema();
    const rows = await db.select().from(images).orderBy(desc(images.createdAt));
    return NextResponse.json({ ok: true, images: rows });
  } catch (error) {
    return NextResponse.json({
      ok: true,
      images: [],
      dbConnected: false,
      dbError: describeError(error),
    });
  }
}

export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const url = String(body?.url ?? "").trim();
  const title = String(body?.title ?? "").trim() || "Image externe";
  const caption = String(body?.caption ?? "").trim();

  if (!/^https?:\/\/\S+/i.test(url) && !url.startsWith("/")) {
    return NextResponse.json(
      { ok: false, error: "Veuillez saisir un lien d'image valide (https://…)." },
      { status: 400 },
    );
  }

  const id = `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const [row] = await db
    .insert(images)
    .values({
      id,
      title,
      caption,
      fileName: url.split("/").pop()?.split("?")[0]?.slice(0, 120) ?? "",
      mimeType: "image/external",
      url,
      byteSize: 0,
    })
    .returning();

  return NextResponse.json({ ok: true, image: row ?? null });
}

export async function DELETE(request: Request) {
  const denied = await guard();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as { id?: string } | null;
  const id = String(body?.id ?? "").trim();
  if (!id) {
    return NextResponse.json({ ok: false, error: "Identifiant requis." }, { status: 400 });
  }

  await db.delete(images).where(eq(images.id, id));
  if (id.startsWith("med-")) {
    await db.delete(mediaChunks).where(eq(mediaChunks.mediaId, id));
    await db.delete(mediaFiles).where(eq(mediaFiles.id, id));
  }

  return NextResponse.json({ ok: true });
}
