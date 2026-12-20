import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { d1Raw, db } from "@/db";
import { admins } from "@/db/schema";
import { ADMIN_COOKIE, computeSessionToken, hashPassword, requireOwner } from "@/lib/admin-auth";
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

export async function PATCH(request: Request) {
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

  const body = (await request.json().catch(() => null)) as {
    email?: string;
    newPassword?: string;
  } | null;

  const targetEmail = (String(body?.email ?? "").trim() || me.email).toLowerCase();
  const newPassword = String(body?.newPassword ?? "");
  if (newPassword.length < 8) {
    return NextResponse.json(
      { ok: false, error: "Le nouveau mot de passe doit contenir au moins 8 caractères." },
      { status: 400 },
    );
  }

  const newHash = hashPassword(newPassword);
  let [updated] = await db
    .update(admins)
    .set({ passwordHash: newHash })
    .where(eq(admins.email, targetEmail))
    .returning({ id: admins.id, email: admins.email, role: admins.role });

  if (!updated && targetEmail === me.email.toLowerCase()) {
    [updated] = await db
      .insert(admins)
      .values({ email: targetEmail, passwordHash: newHash, role: "owner" })
      .returning({ id: admins.id, email: admins.email, role: admins.role });
  }

  if (!updated) {
    return NextResponse.json(
      { ok: false, error: "Compte introuvable dans la base D1." },
      { status: 404 },
    );
  }

  // Mémoriser que le propriétaire a choisi son propre mot de passe dans D1 et maintenir sa session ouverte
  if (updated.email.toLowerCase() === me.email.toLowerCase()) {
    await d1Raw(
      "INSERT INTO `site_settings` (`key`, `value`, `updated_at`) VALUES ('owner_password_customized', '1', unixepoch()) ON CONFLICT(`key`) DO UPDATE SET `value` = '1', `updated_at` = unixepoch()",
    );
    const token = computeSessionToken({ id: updated.id, passwordHash: newHash });
    const store = await cookies();
    store.set(ADMIN_COOKIE, `${updated.id}.${token}`, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
  }

  return NextResponse.json({
    ok: true,
    message: `Votre nouveau mot de passe est enregistré et actif immédiatement pour ${updated.email} !`,
  });
}
