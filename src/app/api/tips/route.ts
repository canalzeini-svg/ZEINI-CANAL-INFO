import { NextResponse } from "next/server";
import { db } from "@/db";
import { tips } from "@/db/schema";
import { describeError, ensureSeeded } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  }

  const payload = (body ?? {}) as { name?: string; location?: string; message?: string };
  const name = String(payload.name ?? "").trim().slice(0, 120);
  const location = String(payload.location ?? "").trim().slice(0, 120);
  const message = String(payload.message ?? "").trim();

  if (message.length < 10) {
    return NextResponse.json(
      { ok: false, error: "Merci de décrire votre information en quelques mots (10 caractères minimum)." },
      { status: 400 },
    );
  }

  try {
    await ensureSeeded();
    const [row] = await db
      .insert(tips)
      .values({ name, location, message: message.slice(0, 4000) })
      .returning({ id: tips.id });

    return NextResponse.json({
      ok: true,
      id: row?.id,
      message: "Votre témoignage a bien été transmis à ZEINI CANAL INFO.",
    });
  } catch (error) {
    console.error("[zeini] tips:", describeError(error));
    return NextResponse.json(
      { ok: false, error: "Envoi momentanément indisponible. Réessayez plus tard." },
      { status: 503 },
    );
  }
}
