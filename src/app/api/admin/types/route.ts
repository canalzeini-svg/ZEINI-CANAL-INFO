import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { articleTypes } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { describeError, ensureSeeded } from "@/lib/data";

export const dynamic = "force-dynamic";

async function guard() {
  try {
    await requireAdmin();
    await ensureSeeded();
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
    await ensureSeeded();
    const rows = await db.select().from(articleTypes).orderBy(asc(articleTypes.sortOrder));
    return NextResponse.json({ ok: true, types: rows });
  } catch {
    const { ARTICLE_TYPES } = await import("@/lib/seed-data");
    return NextResponse.json({
      ok: true,
      types: ARTICLE_TYPES.map((t, i) => ({ id: i + 1, ...t })),
    });
  }
}

export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as {
    name?: string;
    slug?: string;
    description?: string;
    icon?: string;
    color?: string;
    sortOrder?: number;
  } | null;
  const name = String(body?.name ?? "").trim();
  if (!name) {
    return NextResponse.json({ ok: false, error: "Le nom du type est requis." }, { status: 400 });
  }
  const slug =
    String(body?.slug ?? "").trim() ||
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  const [row] = await db
    .insert(articleTypes)
    .values({
      name,
      slug,
      description: String(body?.description ?? "").trim(),
      icon: String(body?.icon ?? "📰").trim() || "📰",
      color: String(body?.color ?? "#077EC0").trim() || "#077EC0",
      sortOrder: Number(body?.sortOrder ?? 0) || 0,
    })
    .onConflictDoNothing()
    .returning();
  return NextResponse.json({ ok: true, type: row ?? null });
}
