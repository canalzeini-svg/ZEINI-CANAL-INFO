import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { tips } from "@/db/schema";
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
  const denied = await guard();
  if (denied) return denied;
  const rows = await db.select().from(tips).orderBy(desc(tips.id));
  return NextResponse.json({ ok: true, tips: rows });
}

export async function PATCH(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { id?: number; status?: string } | null;
  const id = Number(body?.id);
  const status = String(body?.status ?? "").trim();
  if (!id || !status) {
    return NextResponse.json({ ok: false, error: "Paramètres manquants." }, { status: 400 });
  }
  await db.update(tips).set({ status }).where(eq(tips.id, id));
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { id?: number } | null;
  const id = Number(body?.id);
  if (!id) {
    return NextResponse.json({ ok: false, error: "Paramètres manquants." }, { status: 400 });
  }
  await db.delete(tips).where(eq(tips.id, id));
  return NextResponse.json({ ok: true });
}
