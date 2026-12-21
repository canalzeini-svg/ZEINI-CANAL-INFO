import type { Metadata } from "next";
import Link from "next/link";
import AdminLogin from "@/components/AdminLogin";
import MediaPublisher from "@/components/MediaPublisher";
import ZeiniLogo from "@/components/ZeiniLogo";
import { currentAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Vidéo & Podcast — Administration ZEINI CANAL INFO",
  robots: { index: false, follow: false },
};

export default async function AdminMediasPage() {
  const admin = await currentAdmin();
  if (!admin) return <AdminLogin />;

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
          <ZeiniLogo variant="tvbug" gid="zeiniGradAdminMedias" />
          <div>
            <div style={{ fontSize: 17, fontWeight: 800 }}>
              Page Vidéo &amp; Podcast (publication dédiée)
            </div>
            <div style={{ fontSize: 12, color: "#BAE6FD" }}>
              {admin.role === "owner" ? "👑 Propriétaire" : "Administrateur"} ({admin.email})
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <Link className="btn-light" href="/admin" style={{ textDecoration: "none" }}>
            ← Tableau de bord Admin
          </Link>
          <Link className="btn-light" href="/admin/publier" style={{ textDecoration: "none" }}>
            ✍️ Publier un article
          </Link>
          <Link className="btn-light" href="/" style={{ textDecoration: "none" }}>
            🌐 Voir le site
          </Link>
        </div>
      </header>

      <MediaPublisher />
    </div>
  );
}
