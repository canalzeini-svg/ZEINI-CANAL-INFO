import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "@/db/schema";

/**
 * Client Cloudflare D1 via l'API HTTP officielle :
 * POST https://api.cloudflare.com/client/v4/accounts/{account_id}/d1/database/{database_id}/raw
 * Le endpoint /raw renvoie les lignes sous forme de tableaux (format attendu par sqlite-proxy).
 * Les identifiants restent strictement côté serveur (aucune variable NEXT_PUBLIC_).
 */

export const DEFAULT_D1_DATABASE_ID = "936b965b-ae27-49e1-92be-0cde5e04042f";

type D1RawResponse = {
  success: boolean;
  errors?: { code: number; message: string }[];
  result?: { results?: { columns: string[]; rows: unknown[][] }; success?: boolean }[];
};

let cachedDiscoveredAccountId: string | null = null;

function readApiToken(): string {
  const token = (
    process.env.CLOUDFLARE_API_TOKEN ||
    process.env.CLOUDFLARE_D1_API_TOKEN ||
    process.env.CLOUDFLARE_D1_TOKEN ||
    ""
  ).trim();
  if (!token) {
    throw new Error(
      "CLOUDFLARE_API_TOKEN (ou CLOUDFLARE_D1_API_TOKEN) est requis dans Vercel > Settings > Environment Variables.",
    );
  }
  return token;
}

function readDatabaseId(): string {
  return (
    process.env.CLOUDFLARE_D1_DATABASE_ID ||
    process.env.CLOUDFLARE_DATABASE_ID ||
    DEFAULT_D1_DATABASE_ID
  ).trim();
}

async function discoverAccountIdFromCloudflare(apiBase: string, token: string): Promise<string | null> {
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  };

  // 1. /client/v4/accounts
  try {
    const res = await fetch(`${apiBase}/client/v4/accounts?per_page=5`, {
      method: "GET",
      headers,
      cache: "no-store",
    });
    const data = (await res.json().catch(() => null)) as {
      result?: { id?: string }[];
    } | null;
    const found = data?.result?.find((a) => a?.id && /^[a-f0-9]{32}$/i.test(a.id))?.id;
    if (found) return found;
  } catch {
    /* continuer */
  }

  // 2. /client/v4/memberships
  try {
    const res = await fetch(`${apiBase}/client/v4/memberships?per_page=5`, {
      method: "GET",
      headers,
      cache: "no-store",
    });
    const data = (await res.json().catch(() => null)) as {
      result?: { account?: { id?: string } }[];
    } | null;
    const found = data?.result?.find(
      (m) => m?.account?.id && /^[a-f0-9]{32}$/i.test(m.account.id),
    )?.account?.id;
    if (found) return found;
  } catch {
    /* continuer */
  }

  // 3. /client/v4/zones
  try {
    const res = await fetch(`${apiBase}/client/v4/zones?per_page=5`, {
      method: "GET",
      headers,
      cache: "no-store",
    });
    const data = (await res.json().catch(() => null)) as {
      result?: { account?: { id?: string } }[];
    } | null;
    const found = data?.result?.find(
      (z) => z?.account?.id && /^[a-f0-9]{32}$/i.test(z.account.id),
    )?.account?.id;
    if (found) return found;
  } catch {
    /* continuer */
  }

  return null;
}

async function resolveAccountId(apiBase: string, token: string, databaseId: string): Promise<string> {
  const configured = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  const isCustomLocalBase = apiBase !== "https://api.cloudflare.com";

  if (isCustomLocalBase && configured) {
    return configured;
  }

  if (/^[a-f0-9]{32}$/i.test(configured)) {
    return configured;
  }

  if (cachedDiscoveredAccountId) {
    return cachedDiscoveredAccountId;
  }

  const discovered = await discoverAccountIdFromCloudflare(apiBase, token);
  if (discovered) {
    cachedDiscoveredAccountId = discovered;
    return discovered;
  }

  // Vérifier si le jeton lui-même est invalide ou expiré
  try {
    const verifyRes = await fetch(`${apiBase}/client/v4/user/tokens/verify`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (verifyRes.status === 401) {
      throw new Error(
        "Le jeton CLOUDFLARE_API_TOKEN enregistré sur Vercel est invalide ou révoqué. Créez un jeton actif (Account > D1 > Edit) et mettez à jour CLOUDFLARE_API_TOKEN et CLOUDFLARE_ACCOUNT_ID (32 caractères sans tirets) sur Vercel.",
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Le jeton CLOUDFLARE_API_TOKEN")) {
      throw err;
    }
  }

  if (configured && configured.toLowerCase() === databaseId.toLowerCase()) {
    throw new Error(
      "Dans Vercel > Settings > Environment Variables, CLOUDFLARE_ACCOUNT_ID contient l'ID de la base D1 (avec tirets) au lieu de votre Account ID Cloudflare (32 caractères sans tirets, visible dans l'URL dash.cloudflare.com/<ACCOUNT_ID> ou Workers & Pages > Overview). Remplacez-le puis cliquez sur Redeploy.",
    );
  }

  if (!configured) {
    throw new Error(
      "CLOUDFLARE_ACCOUNT_ID est requis dans Vercel > Settings > Environment Variables (32 caractères sans tirets).",
    );
  }

  return configured;
}

export async function d1Raw(sqlText: string, params: unknown[] = []): Promise<unknown[][]> {
  const apiBase = (process.env.CLOUDFLARE_D1_API_BASE || "https://api.cloudflare.com").replace(
    /\/+$/,
    "",
  );
  const token = readApiToken();
  const databaseId = readDatabaseId();
  const accountId = await resolveAccountId(apiBase, token, databaseId);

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
    const message =
      data?.errors?.map((error) => error.message).join(", ") || `HTTP ${response.status}`;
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
