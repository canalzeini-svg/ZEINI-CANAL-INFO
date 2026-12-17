import Link from "next/link";
import ZeiniLogo from "@/components/ZeiniLogo";

export default function NotFound() {
  return (
    <>
      <div className="top-bar">
        <div className="container top-bar-inner">
          <span className="top-date">Édition Quotidienne en Continu</span>
        </div>
      </div>
      <header className="site-header">
        <div className="container">
          <div className="header-row">
            <Link href="/" title="ZEINI CANAL INFO">
              <ZeiniLogo variant="header" gid="zeiniGradNotFound" />
            </Link>
          </div>
        </div>
      </header>
      <main className="article-page">
        <div className="sec-kicker">ERREUR 404</div>
        <h1 style={{ marginTop: 6 }}>Cette page n’existe pas (ou plus) dans nos archives.</h1>
        <p style={{ marginTop: 12, fontSize: 14, color: "#475569", lineHeight: 1.6 }}>
          Le lien que vous avez suivi ne correspond à aucun article de la rédaction de ZEINI CANAL INFO.
          Retournez à la une pour retrouver le direct et les derniers dossiers.
        </p>
        <div className="dl-row">
          <Link href="/" className="btn-navy" style={{ textDecoration: "none" }}>
            ← Retour à la une
          </Link>
          <Link href="/#actualites" className="btn-light" style={{ textDecoration: "none" }}>
            Toutes les actualités
          </Link>
        </div>
      </main>
    </>
  );
}
