import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { radioState } from "@/db/schema";
import { getRadioSnapshot } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET() {
  const snapshot = await getRadioSnapshot();
  return NextResponse.json(snapshot);
}

export async function POST(request: Request) {
  await getRadioSnapshot();
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const payload = (body ?? {}) as { onAir?: boolean };
  const onAir = typeof payload.onAir === "boolean" ? payload.onAir : true;

  const [row] = await db
    .update(radioState)
    .set({
      isOnAir: onAir,
      listeners: sql`greatest(${radioState.listeners}, 1200)`,
      updatedAt: new Date(),
    })
    .where(eq(radioState.id, 1))
    .returning({ onAir: radioState.isOnAir, listeners: radioState.listeners });

  return NextResponse.json(row ?? { onAir, listeners: 4820 });
}
