import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { hashPassword, requireOwner } from "@/lib/admin-auth";
import { describeError, ensureSeeded } from "@/lib/data";

export const dynamic = "force-dynamic";

async function guard() {
  try {
    await requireOwner();
    await ensureSeeded();
    return null;
  } catch (error) {
    const message = describeError(error);
    return NextResponse.json(
      { ok: false, error: message === "unauthorized" ? "Réservé au propriétaire." : message },
      { status: message === "unauthorized" ? 403 : 503 },
    );
  }
}

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  const rows = await db
    .select({ id: admins.id, email: admins.email, role: admins.role, createdAt: admins.createdAt })
    .from(admins)
    .orderBy(asc(admins.id));
  return NextResponse.json({ ok: true, admins: rows });
}

export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
    role?: string;
  } | null;
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  const role = body?.role === "owner" ? "owner" : "admin";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return NextResponse.json({ ok: false, error: "Adresse e-mail invalide." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json(
      { ok: false, error: "Le mot de passe doit contenir au moins 8 caractères." },
      { status: 400 },
    );
  }
  const [row] = await db
    .insert(admins)
    .values({ email, passwordHash: hashPassword(password), role })
    .onConflictDoNothing()
    .returning({ id: admins.id, email: admins.email, role: admins.role });
  if (!row) {
    return NextResponse.json(
      { ok: false, error: "Un administrateur avec cet e-mail existe déjà." },
      { status: 409 },
    );
  }
  return NextResponse.json({ ok: true, admin: row });
}
