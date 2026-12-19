import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { ensureSeeded } from "@/lib/data";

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

function sessionToken(admin: { id: number; passwordHash: string }) {
  return createHash("sha256")
    .update(`${admin.id}::${admin.passwordHash}::zeini-canal-info`)
    .digest("hex");
}

async function findAdminRow(id: number) {
  await ensureSeeded();
  const rows = await db.select().from(admins).where(eq(admins.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function loginAdmin(email: string, password: string): Promise<AdminUser | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !password) return null;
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
}

export async function currentAdmin(): Promise<AdminUser | null> {
  const store = await cookies();
  const raw = store.get(ADMIN_COOKIE)?.value;
  if (!raw) return null;
  const [idPart, token] = raw.split(".");
  const id = Number(idPart);
  if (!id || !token) return null;
  try {
    const admin = await findAdminRow(id);
    if (!admin) return null;
    if (sessionToken(admin) !== token) return null;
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
