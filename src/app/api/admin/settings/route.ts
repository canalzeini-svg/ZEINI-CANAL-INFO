import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { d1Raw, db } from "@/db";
import { radioState, siteSettings } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { describeError, ensureSchema } from "@/lib/data";
import type { RadioConfig, SocialLinks } from "@/lib/site-types";

export const dynamic = "force-dynamic";

async function upsertSetting(key: string, value: string) {
  await d1Raw(
    "INSERT INTO `site_settings` (`key`, `value`, `updated_at`) VALUES (?, ?, unixepoch()) ON CONFLICT(`key`) DO UPDATE SET `value` = excluded.`value`, `updated_at` = unixepoch()",
    [key, value],
  );
}

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Non autorisé." }, { status: 401 });
  }
  try {
    await ensureSchema();
    const [settingsRows, radioRows] = await Promise.all([
      db.select().from(siteSettings),
      db.select().from(radioState).limit(1),
    ]);
    const map = new Map(settingsRows.map((s) => [s.key, s.value]));
    let socialLinks: SocialLinks = {};
    let radioConfig: RadioConfig = {};
    try {
      if (map.get("social_links")) socialLinks = JSON.parse(map.get("social_links")!) as SocialLinks;
    } catch {
      /* ignore */
    }
    try {
      if (map.get("radio_config")) radioConfig = JSON.parse(map.get("radio_config")!) as RadioConfig;
    } catch {
      /* ignore */
    }

    const r = radioRows[0];
    return NextResponse.json({
      ok: true,
      socialLinks,
      radioConfig,
      radioState: {
        isOnAir: r?.isOnAir ?? true,
        listeners: r?.listeners ?? 4820,
      },
    });
  } catch {
    return NextResponse.json({
      ok: true,
      socialLinks: {},
      radioConfig: {},
      radioState: { isOnAir: true, listeners: 4820 },
    });
  }
}

export async function PUT(request: Request) {
  try {
    await requireAdmin();
    await ensureSchema();
  } catch (error) {
    const message = describeError(error);
    return NextResponse.json(
      { ok: false, error: message === "unauthorized" ? "Non autorisé." : message },
      { status: message === "unauthorized" ? 401 : 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    socialLinks?: SocialLinks;
    radioConfig?: RadioConfig;
    radioState?: { isOnAir?: boolean; listeners?: number };
  } | null;

  if (body?.socialLinks && typeof body.socialLinks === "object") {
    const cleaned: SocialLinks = {};
    for (const key of ["facebook", "youtube", "tiktok", "instagram", "x", "telegram", "whatsapp"] as const) {
      const val = String(body.socialLinks[key] ?? "").trim();
      if (val) cleaned[key] = val;
    }
    await upsertSetting("social_links", JSON.stringify(cleaned));
  }

  if (body?.radioConfig && typeof body.radioConfig === "object") {
    const cleaned: RadioConfig = {
      stationName: String(body.radioConfig.stationName ?? "").trim(),
      frequency: String(body.radioConfig.frequency ?? "").trim(),
      streamUrl: String(body.radioConfig.streamUrl ?? "").trim(),
      presenter: String(body.radioConfig.presenter ?? "").trim(),
      accessNote: String(body.radioConfig.accessNote ?? "").trim(),
    };
    await upsertSetting("radio_config", JSON.stringify(cleaned));
  }

  if (body?.radioState && typeof body.radioState === "object") {
    const existing = await db.select().from(radioState).limit(1);
    const isOnAir =
      typeof body.radioState.isOnAir === "boolean"
        ? body.radioState.isOnAir
        : existing[0]?.isOnAir ?? true;
    const listeners =
      typeof body.radioState.listeners === "number" && Number.isFinite(body.radioState.listeners)
        ? Math.max(0, Math.round(body.radioState.listeners))
        : existing[0]?.listeners ?? 4820;

    if (existing[0]) {
      await db
        .update(radioState)
        .set({ isOnAir, listeners })
        .where(eq(radioState.id, existing[0].id));
    } else {
      await db.insert(radioState).values({ isOnAir, listeners });
    }
  }

  return NextResponse.json({ ok: true });
}
