import { NextResponse } from "next/server";
import { registerView } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const views = await registerView(id);
  return NextResponse.json({ ok: true, id, views });
}
