import { pingDb } from "@/db";
import { describeError } from "@/lib/data";

export const dynamic = "force-dynamic";

/**
 * Healthcheck : répond 200 dans tous les cas pour que le site reste affichable.
 * `database` indique l'état réel de Cloudflare D1 ("cloudflare-d1" ou "unavailable").
 */
export async function GET() {
  try {
    await pingDb();
    return Response.json({ ok: true, database: "cloudflare-d1", degraded: false });
  } catch (error) {
    return Response.json({
      ok: true,
      database: "unavailable",
      degraded: true,
      error: describeError(error),
    });
  }
}
