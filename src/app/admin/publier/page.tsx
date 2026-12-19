import type { Metadata } from "next";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { articles, articleTypes } from "@/db/schema";
import AdminLogin from "@/components/AdminLogin";
import ArticlePublisher, { type EditableArticle } from "@/components/ArticlePublisher";
import ZeiniLogo from "@/components/ZeiniLogo";
import { currentAdmin } from "@/lib/admin-auth";
import { ensureSeeded } from "@/lib/data";
import { ARTICLE_TYPES } from "@/lib/seed-data";
import type { ArticleTypeRow } from "@/lib/site-types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Publier une information — Administration ZEINI CANAL INFO",
  robots: { index: false, follow: false },
};

type PageProps = {
  searchParams: Promise<{ id?: string }>;
};

export default async function AdminPublishPage({ searchParams }: PageProps) {
  const admin = await currentAdmin();
  if (!admin) return <AdminLogin />;

  const { id } = await searchParams;
  let types: ArticleTypeRow[] = [];
  let initialArticle: EditableArticle | null = null;

  try {
    await ensureSeeded();
    types = await db.select().from(articleTypes).orderBy(asc(articleTypes.sortOrder));
    if (id) {
      const rows = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
      if (rows[0]) {
        initialArticle = rows[0];
      }
    }
  } catch {
    types = ARTICLE_TYPES.map((type, index) => ({ id: index + 1, ...type }));
  }

  return (
    <div style={{ maxWidth: 1240, margin: "0 auto", padding: "20px 14px 60px" }}>
      <header
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          background: "#062A4E",
          color: "#FFFFFF",
          borderRadius: 16,
          padding: "14px 18px",
          marginBottom: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <ZeiniLogo variant="tvbug" gid="zeiniGradAdminPublier" />
          <div>
            <div style={{ fontSize: 17, fontWeight: 800 }}>
              Publication d&apos;articles &amp; informations
            </div>
            <div style={{ fontSize: 12, color: "#BAE6FD" }}>
              {admin.role === "owner" ? "👑 Propriétaire" : "Administrateur"} ({admin.email}) —
              Région : Algérie
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <Link className="btn-light" href="/admin" style={{ textDecoration: "none" }}>
            ← Tableau de bord Admin
          </Link>
          <Link className="btn-light" href="/" style={{ textDecoration: "none" }}>
            🌐 Voir le site
          </Link>
        </div>
      </header>

      <ArticlePublisher
        key={initialArticle?.id ?? "new"}
        initialArticle={initialArticle}
        types={types}
      />
    </div>
  );
}
