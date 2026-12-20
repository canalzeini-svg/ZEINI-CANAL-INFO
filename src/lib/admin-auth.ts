import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { ensureSeeded } from "@/lib/data";
import { OWNER_ADMIN } from "@/lib/seed-data";

export const ADMIN_COOKIE = "zeini_admin";

export type AdminUser = {
  id: number;
  email: string;
  role: string;
};

/** Hachage scrypt (format "sel:empreinte"). */
export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

function safeCompareText(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

function configuredOwnerEmail(): string {
  return (process.env.ADMIN_OWNER_EMAIL || OWNER_ADMIN.email).trim().toLowerCase();
}

function configuredOwnerEnvPassword(): string {
  return (process.env.ADMIN_PASSWORD || "").trim();
}

function sessionToken(admin: { id: number; passwordHash: string }) {
  return createHash("sha256")
    .update(`${admin.id}::${admin.passwordHash}::zeini-canal-info`)
    .digest("hex");
}

function envOwnerSessionSecret(): string {
  const envPass = configuredOwnerEnvPassword();
  return envPass
    ? createHash("sha256").update(`env-owner::${envPass}`).digest("hex")
    : OWNER_ADMIN.passwordHash;
}

async function findAdminRow(id: number) {
  await ensureSeeded();
  const rows = await db.select().from(admins).where(eq(admins.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function loginAdmin(email: string, password: string): Promise<AdminUser | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !password) return null;

  const ownerEmail = configuredOwnerEmail();
  const envPassword = configuredOwnerEnvPassword();

  // 1. Si ADMIN_PASSWORD est défini dans les variables d'environnement (Vercel),
  // ce vrai code secret devient prioritaire pour le compte propriétaire.
  if (normalized === ownerEmail && envPassword) {
    if (!safeCompareText(password, envPassword)) {
      return null;
    }
    const token = sessionToken({ id: 0, passwordHash: envOwnerSessionSecret() });
    const store = await cookies();
    store.set(ADMIN_COOKIE, `0.${token}`, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return { id: 0, email: ownerEmail, role: "owner" };
  }

  // 2. Connexion via la table `admins` dans Cloudflare D1 (propriétaire + admins ajoutés)
  try {
    await ensureSeeded();
    const rows = await db.select().from(admins).where(eq(admins.email, normalized)).limit(1);
    const admin = rows[0];
    if (!admin || !verifyPassword(password, admin.passwordHash)) return null;
    const store = await cookies();
    store.set(ADMIN_COOKIE, `${admin.id}.${sessionToken(admin)}`, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return { id: admin.id, email: admin.email, role: admin.role };
  } catch {
    // 3. Secours propriétaire si Cloudflare D1 est momentanément injoignable
    if (
      normalized === OWNER_ADMIN.email.toLowerCase() &&
      verifyPassword(password, OWNER_ADMIN.passwordHash)
    ) {
      const fallbackToken = sessionToken({ id: 0, passwordHash: OWNER_ADMIN.passwordHash });
      const store = await cookies();
      store.set(ADMIN_COOKIE, `0.${fallbackToken}`, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 12,
      });
      return { id: 0, email: OWNER_ADMIN.email, role: "owner" };
    }
    return null;
  }
}

export async function currentAdmin(): Promise<AdminUser | null> {
  const store = await cookies();
  const raw = store.get(ADMIN_COOKIE)?.value;
  if (!raw) return null;
  const [idPart, token] = raw.split(".");
  if (idPart === undefined || !token) return null;
  const id = Number(idPart);
  if (!Number.isInteger(id) || id < 0) return null;

  if (id === 0) {
    const expected = sessionToken({ id: 0, passwordHash: envOwnerSessionSecret() });
    if (safeCompareText(token, expected)) {
      return { id: 0, email: configuredOwnerEmail(), role: "owner" };
    }
    return null;
  }

  try {
    const admin = await findAdminRow(id);
    if (!admin) return null;
    // Si ADMIN_PASSWORD est configuré dans l'environnement pour le propriétaire, exiger la session id=0
    if (admin.email.toLowerCase() === configuredOwnerEmail() && configuredOwnerEnvPassword()) {
      return null;
    }
    if (!safeCompareText(sessionToken(admin), token)) return null;
    return { id: admin.id, email: admin.email, role: admin.role };
  } catch {
    return null;
  }
}

export async function isAdmin() {
  return (await currentAdmin()) !== null;
}

export async function requireAdmin() {
  if (!(await currentAdmin())) {
    throw new Error("unauthorized");
  }
}

export async function requireOwner(): Promise<AdminUser> {
  const admin = await currentAdmin();
  if (!admin || admin.role !== "owner") {
    throw new Error("unauthorized");
  }
  return admin;
}

export async function logoutAdmin() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}
