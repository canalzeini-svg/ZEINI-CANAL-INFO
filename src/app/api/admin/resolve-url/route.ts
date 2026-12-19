import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

const ALLOWED_SHORT_HOSTS = new Set([
  "vm.tiktok.com",
  "vt.tiktok.com",
  "www.tiktok.com",
  "m.tiktok.com",
  "tiktok.com",
  "fb.watch",
  "www.facebook.com",
  "m.facebook.com",
  "web.facebook.com",
  "youtu.be",
  "dai.ly",
]);

export async function POST(request: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Non autorisé." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { url?: string } | null;
  const raw = String(body?.url ?? "").trim();
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return NextResponse.json({ ok: false, error: "URL invalide." }, { status: 400 });
  }

  if (parsed.protocol !== "https:" || !ALLOWED_SHORT_HOSTS.has(parsed.hostname.toLowerCase())) {
    return NextResponse.json({ ok: true, resolvedUrl: raw });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const response = await fetch(parsed.toString(), {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; ZeiniCanalInfoEmbed/1.0)",
      },
    }).finally(() => clearTimeout(timer));

    return NextResponse.json({
      ok: true,
      resolvedUrl: response.url || raw,
    });
  } catch {
    return NextResponse.json({ ok: true, resolvedUrl: raw });
  }
}
