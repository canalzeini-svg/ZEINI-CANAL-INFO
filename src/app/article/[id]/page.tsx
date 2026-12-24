/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ArticleActions from "@/components/ArticleActions";
import { AudioEmbedPlayer, VideoEmbedPlayer } from "@/components/MediaEmbed";
import ZeiniLogo from "@/components/ZeiniLogo";
import { getArticle, registerView } from "@/lib/data";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const article = await getArticle(id);
  if (!article) return { title: "Article introuvable — ZEINI CANAL INFO" };

  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://zeini-canal-info.vercel.app";
  const url = `${base}/article/${article.id}`;
  const title = `${article.title} — ZEINI CANAL INFO`;
  const description = article.subtitle || article.content[0]?.slice(0, 160) || "Actualité publiée sur ZEINI CANAL INFO";

  return {
    title,
    description,
    openGraph: {
      type: "article",
      url,
      title,
      description,
      siteName: "ZEINI CANAL INFO",
      images: article.image
        ? [
            {
              url: article.image,
              width: 1200,
              height: 630,
              alt: article.title,
            },
          ]
        : undefined,
      videos: article.videoUrl
        ? [{ url: article.videoUrl, type: "video/mp4" }]
        : undefined,
      audio: article.audioUrl
        ? [{ url: article.audioUrl, type: "audio/mpeg" }]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: article.image ? [article.image] : undefined,
    },
  };
}

export default async function ArticlePage({ params }: PageProps) {
  const { id } = await params;
  const article = await getArticle(id);
  if (!article) notFound();

  const views = await registerView(article.id);
  const formattedViews = new Intl.NumberFormat("fr-FR").format(views);
  const fit = article.imageFit ?? "cover";

  return (
    <>
      <div className="top-bar">
        <div className="container top-bar-inner">
          <span className="top-date">Édition Quotidienne en Continu</span>
          <div className="top-actions">
            <Link href="/" className="radio-pill">
              📺 Direct 24/7
            </Link>
          </div>
        </div>
      </div>
      <header className="site-header">
        <div className="container">
          <div className="header-row">
            <Link href="/" title="ZEINI CANAL INFO">
              <ZeiniLogo variant="header" gid="zeiniGradArticleHeader" />
            </Link>
            <div className="header-controls">
              <Link href="/#actualites" className="fav-header-btn" style={{ textDecoration: "none" }}>
                ← Tous les articles
              </Link>
              <Link href="/#direct-une" className="live-cta" style={{ textDecoration: "none" }}>
                <span className="pulse-dot" /> DIRECT
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="article-page">
        <Link href="/#actualites" className="btn-light article-back" style={{ textDecoration: "none" }}>
          ← Retour aux actualités
        </Link>
        <div className="sec-kicker">{article.rubric}</div>
        <h1 style={{ marginTop: 6 }}>{article.title}</h1>
        <p style={{ marginTop: 10, fontSize: 15, color: "#475569", lineHeight: 1.6 }}>
          {article.subtitle}
        </p>
        <div className="art-meta" style={{ marginTop: 12 }}>
          {article.author} • {article.location} • {article.publishedAt} • {article.readTime} •{" "}
          {formattedViews} lectures
        </div>

        <figure
          className="article-figure"
          style={fit === "contain" ? { background: "#0F172A" } : undefined}
        >
          <img
            src={article.image}
            alt={article.title}
            style={
              fit === "natural"
                ? { width: "100%", height: "auto", maxHeight: "none", objectFit: "contain" }
                : fit === "contain"
                  ? { width: "100%", maxHeight: 580, objectFit: "contain" }
                  : undefined
            }
          />
          {article.imageCaption && (
            <figcaption style={{ background: "#F5F5F5" }}>{article.imageCaption}</figcaption>
          )}
        </figure>

        {article.audioUrl ? (
          <div style={{ margin: "18px 0" }}>
            <AudioEmbedPlayer
              url={article.audioUrl}
              title={article.audioTitle || article.title}
              subtitle={article.author}
            />
          </div>
        ) : null}

        {article.videoUrl ? (
          <div style={{ margin: "18px 0" }}>
            <VideoEmbedPlayer
              url={article.videoUrl}
              title={article.videoTitle || article.title}
              poster={article.image}
            />
          </div>
        ) : null}

        <ArticleActions articleId={article.id} title={article.title} body={article.content.join(" ")} />

        <div style={{ marginTop: 24 }}>
          {article.content.map((paragraph, index) => (
            <p className="editorial-p" key={index}>
              {paragraph}
            </p>
          ))}
        </div>

        <div className="modal-tags">
          {article.tags.map((tag) => (
            <span className="modal-tag" key={tag}>
              #{tag}
            </span>
          ))}
        </div>

        <div
          style={{
            marginTop: 26,
            paddingTop: 16,
            borderTop: "1px solid #E2E8F0",
            fontSize: 12,
            fontWeight: 700,
            color: "#062A4E",
          }}
        >
          © ZEINI CANAL INFO — J’ai une nation qui m’attend
        </div>
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-bottom" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>
            <span>© 2026 ZEINI CANAL INFO — J’ai une nation qui m’attend. Tous droits réservés.</span>
            <span style={{ color: "#7DD3FC", fontWeight: 700 }}>ⵣⴰⵉⵏⵉ ⵢⴷⴰⴶ ⴰⵏ ⵀⴰⵐⴰⵏ</span>
          </div>
          <div className="admin-corner-row">
            <Link href="/admin" className="admin-corner-btn" title="Accès réservé à l'administration">
              🔐 Admin
            </Link>
          </div>
        </div>
      </footer>
    </>
  );
}
