import { d1Raw, pingDb } from "@/db";
import { describeError, ensureSeeded } from "@/lib/data";

export const dynamic = "force-dynamic";

/**
 * Healthcheck : répond 200 dans tous les cas pour que le site reste affichable.
 * `database` indique l'état réel de Cloudflare D1 ("cloudflare-d1" ou "unavailable").
 */
export async function GET() {
  try {
    await pingDb();
    await ensureSeeded();
    const rows = await d1Raw(
      "SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'",
    );
    const tablesCount = Number(rows[0]?.[0] ?? 0);
    return Response.json({
      ok: true,
      database: "cloudflare-d1",
      degraded: false,
      tables: tablesCount,
    });
  } catch (error) {
    return Response.json({
      ok: true,
      database: "unavailable",
      degraded: true,
      error: describeError(error),
    });
  }
}
