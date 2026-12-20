import { NextResponse } from "next/server";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { requireOwner } from "@/lib/admin-auth";
import { describeError, ensureSeeded } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  let me;
  try {
    me = await requireOwner();
    await ensureSeeded();
  } catch (error) {
    const message = describeError(error);
    return NextResponse.json(
      { ok: false, error: message === "unauthorized" ? "Réservé au propriétaire." : message },
      { status: message === "unauthorized" ? 403 : 503 },
    );
  }
  const { id } = await params;
  const targetId = Number(id);
  if (targetId === me.id) {
    return NextResponse.json(
      { ok: false, error: "Vous ne pouvez pas supprimer votre propre compte." },
      { status: 400 },
    );
  }
  const target = await db.select().from(admins).where(eq(admins.id, targetId)).limit(1);
  if (!target[0]) {
    return NextResponse.json({ ok: false, error: "Administrateur introuvable." }, { status: 404 });
  }
  if (target[0].email.toLowerCase() === me.email.toLowerCase()) {
    return NextResponse.json(
      { ok: false, error: "Vous ne pouvez pas supprimer votre propre compte." },
      { status: 400 },
    );
  }
  if (target[0].role === "owner") {
    const owners = await db.select({ value: count() }).from(admins).where(eq(admins.role, "owner"));
    if (Number(owners[0]?.value ?? 0) <= 1) {
      return NextResponse.json(
        { ok: false, error: "Impossible de supprimer le dernier propriétaire." },
        { status: 400 },
      );
    }
  }
  await db.delete(admins).where(eq(admins.id, targetId));
  return NextResponse.json({ ok: true });
}
