import { NextResponse } from "next/server";
import { db } from "@/db";
import { correspondences } from "@/db/schema";
import { ensureSchema } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    senderName?: string;
    senderEmail?: string;
    subject?: string;
    message?: string;
  } | null;

  const senderName = String(body?.senderName ?? "").trim().slice(0, 120);
  const senderEmail = String(body?.senderEmail ?? "").trim().slice(0, 160);
  const subject = String(body?.subject ?? "").trim().slice(0, 200) || "Correspondance générale";
  const message = String(body?.message ?? "").trim().slice(0, 4000);

  if (message.length < 10) {
    return NextResponse.json(
      { ok: false, error: "Veuillez détailler votre correspondance (10 caractères minimum)." },
      { status: 400 },
    );
  }

  try {
    await ensureSchema();
    const [row] = await db
      .insert(correspondences)
      .values({
        senderName,
        senderEmail,
        subject,
        message,
        status: "non_lu",
      })
      .returning({ id: correspondences.id });

    return NextResponse.json({
      ok: true,
      id: row?.id,
      message: "Votre correspondance a bien été transmise à la direction de ZEINI CANAL INFO.",
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Envoi momentanément indisponible." },
      { status: 503 },
    );
  }
}
