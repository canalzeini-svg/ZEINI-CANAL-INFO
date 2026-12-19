import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "@/db/schema";

/**
 * Client Cloudflare D1 via l'API HTTP officielle :
 * POST https://api.cloudflare.com/client/v4/accounts/{account_id}/d1/database/{database_id}/raw
 * Le endpoint /raw renvoie les lignes sous forme de tableaux (format attendu par sqlite-proxy).
 * Les identifiants restent côté serveur (aucune variable NEXT_PUBLIC_).
 */

type D1RawResponse = {
  success: boolean;
  errors?: { code: number; message: string }[];
  result?: { results?: { columns: string[]; rows: unknown[][] }; success?: boolean }[];
};

function readEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `${name} est requis pour se connecter à Cloudflare D1. Configurez ce secret d'environnement.`,
    );
  }
  return value;
}

export async function d1Raw(sqlText: string, params: unknown[] = []): Promise<unknown[][]> {
  const accountId = readEnv("CLOUDFLARE_ACCOUNT_ID");
  const databaseId = readEnv("CLOUDFLARE_D1_DATABASE_ID");
  const token = readEnv("CLOUDFLARE_API_TOKEN");

  const apiBase = (process.env.CLOUDFLARE_D1_API_BASE || "https://api.cloudflare.com").replace(/\/+$/, "");
  const response = await fetch(
    `${apiBase}/client/v4/accounts/${accountId}/d1/database/${databaseId}/raw`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ sql: sqlText, params }),
      cache: "no-store",
    },
  );

  const data = (await response.json().catch(() => null)) as D1RawResponse | null;
  if (!response.ok || !data?.success) {
    const message = data?.errors?.map((error) => error.message).join(", ") || `HTTP ${response.status}`;
    throw new Error(`Cloudflare D1: ${message}`);
  }

  return data.result?.[0]?.results?.rows ?? [];
}

export const db = drizzle(
  async (sqlText, params, method) => {
    const rows = await d1Raw(sqlText, params as unknown[]);
    if (method === "get") {
      return { rows: rows[0] ?? [] };
    }
    return { rows };
  },
  { schema },
);

export async function pingDb() {
  await d1Raw("select 1");
  return true;
}
