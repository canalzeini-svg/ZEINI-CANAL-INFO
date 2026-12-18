import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "zeini_admin";

/**
 * Mot de passe admin : variable d'environnement ADMIN_PASSWORD.
 * Valeur de secours pour la démonstration — à remplacer sur Vercel.
 */
export function adminPassword() {
  return process.env.ADMIN_PASSWORD || "zeini-admin-2026";
}

function adminToken() {
  return createHash("sha256")
    .update(`${adminPassword()}::zeini-canal-info`)
    .digest("hex");
}

export function checkPassword(candidate: string) {
  const expected = Buffer.from(adminPassword());
  const given = Buffer.from(candidate);
  if (expected.length !== given.length) return false;
  return timingSafeEqual(expected, given);
}

export async function isAdmin() {
  const store = await cookies();
  const value = store.get(ADMIN_COOKIE)?.value;
  return value === adminToken();
}

export async function setAdminCookie() {
  const store = await cookies();
  store.set(ADMIN_COOKIE, adminToken(), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function clearAdminCookie() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}

export async function requireAdmin() {
  if (!(await isAdmin())) {
    throw new Error("unauthorized");
  }
}
