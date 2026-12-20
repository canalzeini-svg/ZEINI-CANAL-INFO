import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { pushNotifications, tickerItems } from "@/db/schema";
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
    const rows = await db.select().from(pushNotifications).orderBy(desc(pushNotifications.id));
    return NextResponse.json({ ok: true, notifications: rows });
  } catch {
    return NextResponse.json({ ok: true, notifications: [] });
  }
}

export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as {
    title?: string;
    body?: string;
    targetUrl?: string;
    urgent?: boolean;
    alsoAddToWire?: boolean;
  } | null;

  const title = String(body?.title ?? "").trim();
  const messageBody = String(body?.body ?? "").trim();
  const targetUrl = String(body?.targetUrl ?? "").trim() || "/";
  const urgent = Boolean(body?.urgent);

  if (!title || !messageBody) {
    return NextResponse.json(
      { ok: false, error: "Le titre et le message de la notification sont requis." },
      { status: 400 },
    );
  }

  const [row] = await db
    .insert(pushNotifications)
    .values({
      title,
      body: messageBody,
      targetUrl,
      urgent,
    })
    .returning();

  if (body?.alsoAddToWire) {
    const nowTime = new Intl.DateTimeFormat("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date());
    await db.insert(tickerItems).values({
      badge: urgent ? `ALERTE • ${title.toUpperCase()}` : `${nowTime} • ${title.toUpperCase()}`,
      urgent,
      text: messageBody,
      sortOrder: 0,
    });
  }

  return NextResponse.json({ ok: true, notification: row ?? null });
}

export async function DELETE(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { id?: number } | null;
  const id = Number(body?.id);
  if (!id) {
    return NextResponse.json({ ok: false, error: "Identifiant requis." }, { status: 400 });
  }
  await db.delete(pushNotifications).where(eq(pushNotifications.id, id));
  return NextResponse.json({ ok: true });
}
