import { pingDb } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await pingDb();
    return Response.json({ ok: true, database: "cloudflare-d1" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
