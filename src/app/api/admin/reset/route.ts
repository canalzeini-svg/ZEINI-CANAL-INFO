import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/admin-auth";
import { describeError, resetDemoData } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await requireOwner();
  } catch (error) {
    const message = describeError(error);
    return NextResponse.json(
      {
        ok: false,
        error:
          message === "unauthorized"
            ? "Action réservée au propriétaire du site."
            : message,
      },
      { status: message === "unauthorized" ? 403 : 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    confirm?: boolean;
    clearSubscribers?: boolean;
  } | null;

  if (!body?.confirm) {
    return NextResponse.json(
      { ok: false, error: "Veuillez confirmer la réinitialisation des données de test." },
      { status: 400 },
    );
  }

  try {
    await resetDemoData({ clearSubscribers: Boolean(body.clearSubscribers) });
    return NextResponse.json({
      ok: true,
      message:
        "Toutes les données de test ont été effacées. Vos comptes administrateurs et le classement des types de médias ont été conservés : vous pouvez démarrer vos vraies publications.",
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: `Réinitialisation impossible : ${describeError(error)}` },
      { status: 503 },
    );
  }
}
