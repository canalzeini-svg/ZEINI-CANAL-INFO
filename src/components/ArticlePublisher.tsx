"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { AudioEmbedPlayer, VideoEmbedPlayer } from "@/components/MediaEmbed";
import {
  formatDurationLabel,
  resolveSocialVideoUrl,
  uploadMediaFileToSite,
} from "@/lib/client-upload";
import { parseVideoSource } from "@/lib/media-embed";
import type { ArticleRow, ArticleTypeRow, ImageFitMode } from "@/lib/site-types";

export const EDITORIAL_RUBRICS = [
  "Sahara & Sahel",
  "Société & Nation",
  "Culture & Tifinagh",
  "Économie & Eau",
  "Diaspora & Jeunesse",
] as const;

export type EditableArticle = Partial<ArticleRow> & {
  id?: string;
  publishedOrder?: number;
};

type Props = {
  initialArticle?: EditableArticle | null;
  types: ArticleTypeRow[];
  onSaved?: (article: ArticleRow) => void;
  onCancel?: () => void;
};

function formatFrenchDateNow(): string {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date());
  } catch {
    return "À l'instant";
  }
}

export default function ArticlePublisher({
  initialArticle = null,
  types,
  onSaved,
  onCancel,
}: Props) {
  const editingId = initialArticle?.id ?? null;
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const detailsRef = useRef<HTMLTextAreaElement | null>(null);

  const [title, setTitle] = useState(initialArticle?.title ?? "");
  const [rubric, setRubric] = useState(initialArticle?.rubric ?? EDITORIAL_RUBRICS[0]);
  const [typeId, setTypeId] = useState<string>(
    initialArticle?.typeId != null
      ? String(initialArticle.typeId)
      : types[0]?.id != null
        ? String(types[0].id)
        : "",
  );

  // 1. Photo (toutes versions & toutes dimensions)
  const [image, setImage] = useState(initialArticle?.image ?? "");
  const [imageUrlInput, setImageUrlInput] = useState(
    initialArticle?.image &&
      !initialArticle.image.startsWith("data:") &&
      !initialArticle.image.startsWith("/api/media/")
      ? initialArticle.image
      : "",
  );
  const [imageFit, setImageFit] = useState<ImageFitMode>(
    initialArticle?.imageFit === "contain" || initialArticle?.imageFit === "natural"
      ? initialArticle.imageFit
      : "cover",
  );
  const [imageMeta, setImageMeta] = useState<string | null>(null);
  const [imageCaption, setImageCaption] = useState(initialArticle?.imageCaption ?? "");
  const [photoProgress, setPhotoProgress] = useState<number | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryImages, setLibraryImages] = useState<
    {
      id: string;
      title: string;
      caption: string;
      url: string;
      mimeType: string;
      width: number | null;
      height: number | null;
      byteSize: number;
    }[]
  >([]);

  // 2. Chapeau
  const [subtitle, setSubtitle] = useState(initialArticle?.subtitle ?? "");

  // 3. Détails écrits de l'article
  const [detailsText, setDetailsText] = useState(
    Array.isArray(initialArticle?.content) ? initialArticle.content.join("\n\n") : "",
  );

  // 4. Vidéo (réseaux sociaux ou fichier toutes versions)
  const [videoUrl, setVideoUrl] = useState(initialArticle?.videoUrl ?? "");
  const [videoTitle, setVideoTitle] = useState(initialArticle?.videoTitle ?? "");
  const [videoProgress, setVideoProgress] = useState<number | null>(null);
  const [resolvingSocial, setResolvingSocial] = useState(false);

  // 5. Audio (MP3, MP4/M4A, WAV/WAVE & toutes versions)
  const [audioUrl, setAudioUrl] = useState(initialArticle?.audioUrl ?? "");
  const [audioTitle, setAudioTitle] = useState(initialArticle?.audioTitle ?? "");
  const [audioProgress, setAudioProgress] = useState<number | null>(null);

  // Métadonnées complémentaires
  const [author, setAuthor] = useState(initialArticle?.author ?? "Rédaction ZEINI CANAL INFO");
  const [location, setLocation] = useState(initialArticle?.location ?? "Algérie");
  const [publishedAt, setPublishedAt] = useState(initialArticle?.publishedAt ?? "À l'instant");
  const [readTime, setReadTime] = useState(initialArticle?.readTime ?? "");
  const [tagsText, setTagsText] = useState(
    Array.isArray(initialArticle?.tags) ? initialArticle.tags.join(", ") : "",
  );
  const [featured, setFeatured] = useState<boolean>(initialArticle?.featured ?? true);
  const [status, setStatus] = useState<"published" | "pending" | "archived">(
    initialArticle?.status === "pending" || initialArticle?.status === "archived"
      ? initialArticle.status
      : "published",
  );
  const [publishedOrder, setPublishedOrder] = useState<number>(
    initialArticle?.publishedOrder ?? 1,
  );

  const [showPreview, setShowPreview] = useState(true);
  const [draggingPhoto, setDraggingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedArticle, setSavedArticle] = useState<{ id: string; title: string } | null>(null);

  const paragraphs = useMemo(
    () =>
      detailsText
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean),
    [detailsText],
  );

  const tags = useMemo(
    () =>
      tagsText
        .split(",")
        .map((tag) => tag.trim().replace(/^#+/, ""))
        .filter(Boolean),
    [tagsText],
  );

  const wordCount = useMemo(() => {
    const combined = `${subtitle} ${paragraphs.join(" ")}`.trim();
    if (!combined) return 0;
    return combined.split(/\s+/).filter(Boolean).length;
  }, [subtitle, paragraphs]);

  const estimatedReadTime = useMemo(() => {
    const minutes = Math.max(1, Math.ceil(wordCount / 190));
    return `${minutes} min de lecture`;
  }, [wordCount]);

  const selectedType = useMemo(
    () => types.find((t) => String(t.id) === typeId) ?? null,
    [types, typeId],
  );

  const parsedVideo = useMemo(() => parseVideoSource(videoUrl), [videoUrl]);

  async function handlePhotoFile(file: File | null | undefined) {
    if (!file) return;
    setError(null);
    setPhotoProgress(1);
    try {
      const uploaded = await uploadMediaFileToSite(file, "image", (pct) => setPhotoProgress(pct));
      setImage(uploaded.url);
      setImageUrlInput("");
      const dim =
        uploaded.width && uploaded.height ? `${uploaded.width}×${uploaded.height} px • ` : "";
      const kb = Math.max(1, Math.round(uploaded.byteSize / 1024));
      setImageMeta(`${dim}${uploaded.mimeType.replace("image/", "").toUpperCase()} • ${kb} Ko`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'importer cette image.");
    } finally {
      setPhotoProgress(null);
    }
  }

  async function handleVideoFile(file: File | null | undefined) {
    if (!file) return;
    setError(null);
    setVideoProgress(1);
    try {
      const uploaded = await uploadMediaFileToSite(file, "video", (pct) => setVideoProgress(pct));
      setVideoUrl(uploaded.url);
      if (!videoTitle.trim()) {
        setVideoTitle(file.name.replace(/\.[^.]+$/, ""));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'importer cette vidéo.");
    } finally {
      setVideoProgress(null);
    }
  }

  async function handleAudioFile(file: File | null | undefined) {
    if (!file) return;
    setError(null);
    setAudioProgress(1);
    try {
      const uploaded = await uploadMediaFileToSite(file, "audio", (pct) => setAudioProgress(pct));
      setAudioUrl(uploaded.url);
      if (!audioTitle.trim()) {
        const dur = formatDurationLabel(uploaded.durationSec);
        const cleanName = file.name.replace(/\.[^.]+$/, "");
        setAudioTitle(dur ? `${cleanName} (${dur})` : cleanName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'importer ce fichier audio.");
    } finally {
      setAudioProgress(null);
    }
  }

  async function handleSocialVideoPaste(rawValue: string) {
    setVideoUrl(rawValue);
    const trimmed = rawValue.trim();
    if (!trimmed) return;
    if (
      trimmed.includes("vm.tiktok.com") ||
      trimmed.includes("vt.tiktok.com") ||
      trimmed.includes("fb.watch") ||
      trimmed.includes("facebook.com/share/")
    ) {
      setResolvingSocial(true);
      const resolved = await resolveSocialVideoUrl(trimmed);
      setVideoUrl(resolved);
      setResolvingSocial(false);
    }
  }

  function applyImageUrl(urlValue: string) {
    setImageUrlInput(urlValue);
    const trimmed = urlValue.trim();
    if (trimmed) {
      setImage(trimmed);
      setImageMeta("Lien image externe (dimensions d'origine)");
    } else if (!image.startsWith("/api/media/") && !image.startsWith("data:")) {
      setImage("");
      setImageMeta(null);
    }
  }

  function clearPhoto() {
    setImage("");
    setImageUrlInput("");
    setImageMeta(null);
    if (photoInputRef.current) photoInputRef.current.value = "";
  }

  async function toggleImageLibrary() {
    const next = !libraryOpen;
    setLibraryOpen(next);
    if (next) {
      setLibraryLoading(true);
      try {
        const res = await fetch("/api/admin/images");
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          images?: typeof libraryImages;
        } | null;
        if (data?.ok && Array.isArray(data.images)) {
          setLibraryImages(data.images);
        }
      } finally {
        setLibraryLoading(false);
      }
    }
  }

  function insertNewParagraph() {
    const next = detailsText.trim() ? `${detailsText.replace(/\s+$/, "")}\n\n` : "";
    setDetailsText(next);
    requestAnimationFrame(() => {
      if (detailsRef.current) {
        detailsRef.current.focus();
        detailsRef.current.selectionStart = next.length;
        detailsRef.current.selectionEnd = next.length;
      }
    });
  }

  function resetForNewPublication() {
    setTitle("");
    setImage("");
    setImageUrlInput("");
    setImageFit("cover");
    setImageMeta(null);
    setImageCaption("");
    setSubtitle("");
    setDetailsText("");
    setVideoUrl("");
    setVideoTitle("");
    setAudioUrl("");
    setAudioTitle("");
    setTagsText("");
    setReadTime("");
    setPublishedAt("À l'instant");
    setFeatured(true);
    setPublishedOrder(1);
    setError(null);
    setSavedArticle(null);
  }

  const isUploadingAny = photoProgress !== null || videoProgress !== null || audioProgress !== null;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSavedArticle(null);

    if (!title.trim()) {
      setError("Veuillez saisir le titre de l'article / de l'information.");
      return;
    }
    if (!image.trim()) {
      setError(
        "Avant de publier une information, la photo de l'article est obligatoire (Zone 1).",
      );
      return;
    }
    if (!subtitle.trim()) {
      setError(
        "Avant de publier une information, le chapeau de l'article est obligatoire (Zone 2).",
      );
      return;
    }
    if (paragraphs.length === 0) {
      setError(
        "Avant de publier une information, le texte écrit des détails de l'article est obligatoire (Zone 3).",
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        subtitle: subtitle.trim(),
        rubric,
        typeId: typeId === "" ? null : Number(typeId),
        author: author.trim() || "Rédaction ZEINI CANAL INFO",
        location: location.trim() || "Algérie",
        publishedAt: publishedAt.trim() || "À l'instant",
        readTime: readTime.trim() || estimatedReadTime,
        featured,
        publishedOrder: Number.isFinite(publishedOrder) ? publishedOrder : 1,
        image: image.trim(),
        imageCaption: imageCaption.trim(),
        imageFit,
        videoUrl: videoUrl.trim(),
        videoTitle: videoTitle.trim(),
        audioUrl: audioUrl.trim(),
        audioTitle: audioTitle.trim(),
        status,
        content: paragraphs,
        tags,
      };

      const endpoint = editingId
        ? `/api/admin/articles/${encodeURIComponent(editingId)}`
        : "/api/admin/articles";
      const method = editingId ? "PUT" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        article?: ArticleRow;
      } | null;

      if (!response.ok || !data?.ok || !data.article) {
        throw new Error(data?.error ?? `Erreur lors de la publication (HTTP ${response.status}).`);
      }

      setSavedArticle({ id: data.article.id, title: data.article.title });
      if (onSaved) onSaved(data.article);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publication impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      {/* Bandeau supérieur avec vérification des éléments obligatoires */}
      <div
        className="pub-zone"
        style={{
          marginBottom: 20,
          background: "linear-gradient(135deg, #062A4E, #0B5C98)",
          color: "#FFFFFF",
          border: "none",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: "#7DD3FC", letterSpacing: "0.08em" }}>
              ✍️ SALLE DE PUBLICATION MULTIMÉDIA • ZEINI CANAL INFO
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>
              {editingId
                ? "Modifier l'article & ses médias"
                : "Publier une information complète (Photo + Écrit + Vidéo / Audio)"}
            </h2>
            <p style={{ fontSize: 13, color: "#E0F2FE", marginTop: 4, maxWidth: 740 }}>
              Comme pour les articles classés du site, toute publication requiert{" "}
              <strong>le titre classé</strong>, <strong>la photo</strong> (toutes versions &amp;
              dimensions), <strong>le chapeau</strong> et <strong>les détails écrits</strong>. Vous
              pouvez également y joindre une <strong>vidéo (fichier ou lien réseau social)</strong>{" "}
              et un <strong>audio (MP3, MP4, WAV…)</strong>.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              className="btn-light"
              style={{ padding: "9px 14px", fontSize: 12 }}
              onClick={() => setShowPreview((prev) => !prev)}
            >
              {showPreview ? "Masquer l'aperçu" : "👁 Afficher l'aperçu"}
            </button>
            {onCancel && (
              <button
                type="button"
                className="btn-light"
                style={{ padding: "9px 14px", fontSize: 12 }}
                onClick={onCancel}
              >
                ← Retour à la liste
              </button>
            )}
          </div>
        </div>

        {/* Barre d'état des 4 piliers obligatoires + 2 médias optionnels */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            marginTop: 14,
            paddingTop: 12,
            borderTop: "1px solid rgba(255,255,255,0.16)",
            fontSize: 11.5,
            fontWeight: 800,
          }}
        >
          {[
            { ok: Boolean(title.trim()), label: "Titre & Classement *" },
            { ok: Boolean(image.trim()), label: "1. Photo *" },
            { ok: Boolean(subtitle.trim()), label: "2. Chapeau *" },
            { ok: paragraphs.length > 0, label: "3. Détails écrits *" },
            { ok: Boolean(videoUrl.trim()), label: "4. Vidéo / Réseau social", optional: true },
            { ok: Boolean(audioUrl.trim()), label: "5. Audio MP3/MP4/WAV", optional: true },
          ].map((item) => (
            <span
              key={item.label}
              style={{
                padding: "4px 10px",
                borderRadius: 999,
                background: item.ok
                  ? "#059669"
                  : item.optional
                    ? "rgba(255,255,255,0.12)"
                    : "rgba(254,226,226,0.2)",
                color: "#FFFFFF",
              }}
            >
              {item.ok ? "✓" : item.optional ? "＋" : "○"} {item.label}
            </span>
          ))}
        </div>
      </div>

      {error && (
        <div
          className="pub-zone"
          style={{
            marginBottom: 18,
            borderColor: "#FCA5A5",
            background: "#FEF2F2",
            color: "#991B1B",
            padding: "14px 18px",
            fontWeight: 700,
            fontSize: 13,
          }}
        >
          ⚠ {error}
        </div>
      )}

      {savedArticle && (
        <div
          className="pub-zone"
          style={{
            marginBottom: 18,
            borderColor: "#6EE7B7",
            background: "#ECFDF5",
            color: "#065F46",
            padding: "16px 20px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontSize: 14, fontWeight: 800 }}>
                ✓ {editingId ? "Modifications enregistrées" : "Information publiée avec succès"} !
              </div>
              <div style={{ fontSize: 12.5, marginTop: 2 }}>
                « {savedArticle.title} » est maintenant visible en ligne sur ZEINI CANAL INFO.
              </div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <Link
                href={`/article/${encodeURIComponent(savedArticle.id)}`}
                target="_blank"
                className="btn-navy"
                style={{ textDecoration: "none", padding: "9px 14px", fontSize: 12 }}
              >
                👁 Voir l&apos;article publié ↗
              </Link>
              {!editingId && (
                <button
                  type="button"
                  className="btn-light"
                  style={{ padding: "9px 14px", fontSize: 12 }}
                  onClick={resetForNewPublication}
                >
                  + Publier une autre information
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className={`pub-studio${showPreview ? " with-preview" : ""}`}>
        <form onSubmit={(event) => void handleSubmit(event)} style={{ display: "grid", gap: 20 }}>
          {/* EN-TÊTE : TITRE & CLASSEMENT MÉDIA */}
          <section className="pub-zone">
            <div className="pub-zone-header">
              <div>
                <span className="pub-step-badge">📰 Identification &amp; Classement Média</span>
                <h3 className="pub-zone-title">Titre et catégorie de l&apos;information *</h3>
                <p className="pub-zone-desc">
                  Choisissez le type d&apos;information (comme dans la barre du haut du site) et sa
                  rubrique éditoriale.
                </p>
              </div>
            </div>

            <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, color: "#062A4E" }}>
              Titre principal de l&apos;article / de l&apos;information *
              <input
                className="field"
                style={{
                  marginTop: 6,
                  fontSize: 16,
                  fontWeight: 800,
                  padding: "13px 15px",
                  background: "#F8FAFC",
                }}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Ex : Lancement d'un nouveau programme éducatif et hydraulique dans le Sud…"
                required
              />
            </label>

            <div className="form-2col" style={{ marginTop: 6 }}>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Type / Genre d&apos;information (Classement média)
                <select
                  className="field"
                  style={{ marginTop: 5, marginBottom: 0 }}
                  value={typeId}
                  onChange={(event) => setTypeId(event.target.value)}
                >
                  <option value="">— Sans type spécifique —</option>
                  {types.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.icon} {t.name}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Rubrique éditoriale
                <select
                  className="field"
                  style={{ marginTop: 5, marginBottom: 0 }}
                  value={rubric}
                  onChange={(event) => setRubric(event.target.value)}
                >
                  {EDITORIAL_RUBRICS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          {/* ZONE 1 : PLACE DE LA PHOTO (TOUTES VERSIONS & DIMENSIONS) */}
          <section className="pub-zone">
            <div className="pub-zone-header">
              <div>
                <span className="pub-step-badge">📷 1. Place de la photo (Obligatoire *)</span>
                <h3 className="pub-zone-title">
                  Photo de l&apos;article — Toutes versions &amp; toutes dimensions
                </h3>
                <p className="pub-zone-desc">
                  Accepte tous les formats d&apos;images (JPG, JPEG, PNG, WEBP, AVIF, GIF animé,
                  SVG, BMP, ICO, TIFF, HEIC) et toutes les tailles/orientations (paysage, portrait,
                  carré, affiche).
                </p>
              </div>
              {imageMeta && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    color: "#047857",
                    background: "#ECFDF5",
                    padding: "4px 10px",
                    borderRadius: 999,
                  }}
                >
                  ✓ {imageMeta}
                </span>
              )}
            </div>

            <input
              ref={photoInputRef}
              type="file"
              accept="image/*,.jpg,.jpeg,.jfif,.png,.webp,.avif,.gif,.svg,.bmp,.ico,.tif,.tiff,.heic,.heif"
              style={{ display: "none" }}
              onChange={(event) => void handlePhotoFile(event.target.files?.[0])}
            />

            {!image ? (
              <div
                className={`pub-photo-dropzone${draggingPhoto ? " dragging" : ""}`}
                onClick={() => photoInputRef.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDraggingPhoto(true);
                }}
                onDragLeave={() => setDraggingPhoto(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDraggingPhoto(false);
                  void handlePhotoFile(event.dataTransfer.files?.[0]);
                }}
              >
                <div style={{ fontSize: 36, marginBottom: 8 }}>🖼️</div>
                <div style={{ fontSize: 14.5, fontWeight: 800, color: "#062A4E" }}>
                  {photoProgress !== null
                    ? `Téléversement de l'image en cours (${photoProgress}%)…`
                    : "Cliquez ici ou glissez-déposez votre photo (toutes dimensions & tous formats)"}
                </div>
                <p style={{ fontSize: 12, color: "#64748B", marginTop: 4 }}>
                  JPG, PNG, WEBP, AVIF, GIF, SVG, BMP… Format et dimensions d&apos;origine
                  conservés jusqu&apos;à 20 Mo
                </p>
                <button
                  type="button"
                  className="btn-navy"
                  style={{ marginTop: 12, padding: "9px 16px", fontSize: 12 }}
                  disabled={photoProgress !== null}
                  onClick={(event) => {
                    event.stopPropagation();
                    photoInputRef.current?.click();
                  }}
                >
                  📁 Choisir une image sur mon appareil
                </button>
              </div>
            ) : (
              <div>
                <div
                  className="pub-photo-preview"
                  style={
                    imageFit === "natural"
                      ? { aspectRatio: "auto", maxHeight: 520, background: "#0F172A" }
                      : { background: "#0F172A" }
                  }
                >
                  <img
                    src={image}
                    alt={title || "Aperçu de la photo"}
                    style={{
                      width: "100%",
                      height: imageFit === "natural" ? "auto" : "100%",
                      maxHeight: imageFit === "natural" ? 520 : undefined,
                      objectFit: imageFit === "contain" ? "contain" : "cover",
                    }}
                  />
                </div>
                <div className="pub-photo-actions">
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                    <span style={{ fontSize: 11.5, fontWeight: 800, color: "#062A4E" }}>
                      Affichage des dimensions :
                    </span>
                    {(
                      [
                        ["cover", "Plein cadre (16:10)"],
                        ["contain", "Entière sans recadrage"],
                        ["natural", "Dimensions naturelles"],
                      ] as [ImageFitMode, string][]
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        className={`pill-btn${imageFit === mode ? " active" : ""}`}
                        style={{ padding: "5px 10px", fontSize: 11 }}
                        onClick={() => setImageFit(mode)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      className="btn-light"
                      style={{ padding: "7px 12px", fontSize: 12 }}
                      onClick={() => photoInputRef.current?.click()}
                    >
                      🔄 Changer
                    </button>
                    <button
                      type="button"
                      className="btn-navy"
                      style={{ padding: "7px 12px", fontSize: 12, background: "#B91C1C" }}
                      onClick={clearPhoto}
                    >
                      ✕ Retirer
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn-light"
                style={{ padding: "8px 14px", fontSize: 12 }}
                onClick={() => void toggleImageLibrary()}
              >
                {libraryOpen
                  ? "Masquer la banque d'images D1"
                  : "🗂️ Choisir une image déjà enregistrée dans la base de données D1"}
              </button>

              {libraryOpen && (
                <div
                  style={{
                    marginTop: 10,
                    padding: 14,
                    borderRadius: 12,
                    border: "1px solid #CBD5E1",
                    background: "#F8FAFC",
                  }}
                >
                  {libraryLoading ? (
                    <p style={{ fontSize: 12.5, color: "#64748B" }}>
                      Chargement des images de la base Cloudflare D1…
                    </p>
                  ) : libraryImages.length === 0 ? (
                    <p style={{ fontSize: 12.5, color: "#64748B" }}>
                      Aucune image enregistrée dans la table <code>images</code> pour le moment.
                      Toute image importée ci-dessus y sera ajoutée automatiquement.
                    </p>
                  ) : (
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(135px, 1fr))",
                        gap: 10,
                      }}
                    >
                      {libraryImages.map((imgItem) => (
                        <button
                          key={imgItem.id}
                          type="button"
                          onClick={() => {
                            setImage(imgItem.url);
                            setImageUrlInput("");
                            if (imgItem.caption && !imageCaption.trim()) {
                              setImageCaption(imgItem.caption);
                            }
                            const dim =
                              imgItem.width && imgItem.height
                                ? `${imgItem.width}×${imgItem.height} px`
                                : "Image D1";
                            setImageMeta(dim);
                            setLibraryOpen(false);
                          }}
                          style={{
                            border: "1px solid #CBD5E1",
                            borderRadius: 10,
                            overflow: "hidden",
                            background: "#FFFFFF",
                            padding: 6,
                            cursor: "pointer",
                            textAlign: "left",
                          }}
                        >
                          <img
                            src={imgItem.url}
                            alt={imgItem.title}
                            style={{
                              width: "100%",
                              aspectRatio: "16 / 10",
                              objectFit: "cover",
                              borderRadius: 6,
                              background: "#0F172A",
                            }}
                          />
                          <div
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              color: "#062A4E",
                              marginTop: 5,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {imgItem.title || imgItem.id}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="form-2col" style={{ marginTop: 14 }}>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Ou coller le lien d&apos;une image en ligne (https://…)
                <input
                  className="field"
                  style={{ marginTop: 5, marginBottom: 0 }}
                  type="url"
                  value={imageUrlInput}
                  onChange={(event) => applyImageUrl(event.target.value)}
                  placeholder="https://exemple.com/image.png"
                />
              </label>

              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Légende / Crédit de la photo
                <input
                  className="field"
                  style={{ marginTop: 5, marginBottom: 0 }}
                  type="text"
                  value={imageCaption}
                  onChange={(event) => setImageCaption(event.target.value)}
                  placeholder="Ex : Rédaction ZEINI CANAL INFO — Algérie"
                />
              </label>
            </div>
          </section>

          {/* ZONE 2 : PLACE DU CHAPEAU DE L'ARTICLE */}
          <section className="pub-zone">
            <div className="pub-zone-header">
              <div>
                <span className="pub-step-badge">📝 2. Place du chapeau (Obligatoire *)</span>
                <h3 className="pub-zone-title">Chapeau / Résumé d&apos;accroche de l&apos;article *</h3>
                <p className="pub-zone-desc">
                  1 à 3 phrases résumant l&apos;essentiel de l&apos;information (affiché sous le
                  titre à la Une, sur les cartes d&apos;articles et en tête de lecture).
                </p>
              </div>
            </div>

            <textarea
              className="pub-chapeau-input"
              rows={3}
              value={subtitle}
              onChange={(event) => setSubtitle(event.target.value)}
              placeholder="Rédigez ici le chapeau de l'article…"
              required
            />
            <div className="pub-counter-row">
              <span>Accroche principale visible avant l&apos;ouverture de l&apos;article.</span>
              <span>{subtitle.trim().length} caractères</span>
            </div>
          </section>

          {/* ZONE 3 : PLACE DES DÉTAILS ÉCRITS DE L'ARTICLE */}
          <section className="pub-zone">
            <div className="pub-zone-header">
              <div>
                <span className="pub-step-badge">📖 3. Place des détails écrits (Obligatoire *)</span>
                <h3 className="pub-zone-title">
                  Article écrit &amp; détails complets de l&apos;information *
                </h3>
                <p className="pub-zone-desc">
                  Rédigez le développement complet de l&apos;information (faits, contexte,
                  citations). Chaque retour à la ligne forme un paragraphe structuré.
                </p>
              </div>
              <button
                type="button"
                className="btn-light"
                style={{ padding: "7px 12px", fontSize: 12 }}
                onClick={insertNewParagraph}
              >
                + Nouveau paragraphe
              </button>
            </div>

            <textarea
              ref={detailsRef}
              className="pub-details-input"
              rows={10}
              value={detailsText}
              onChange={(event) => setDetailsText(event.target.value)}
              placeholder={
                "Premier paragraphe : exposez les faits détaillés…\n\nDeuxième paragraphe : développez le contexte, les témoignages et les explications…"
              }
              required
            />

            <div className="pub-counter-row">
              <span>
                {paragraphs.length} paragraphe{paragraphs.length > 1 ? "s" : ""} • {wordCount} mot
                {wordCount > 1 ? "s" : ""}
              </span>
              <span>Temps de lecture : {readTime.trim() || estimatedReadTime}</span>
            </div>
          </section>

          {/* ZONE 4 : ESPACE DE PUBLICATION VIDÉO (RÉSEAUX SOCIAUX OU FICHIER TOUTES VERSIONS) */}
          <section className="pub-zone">
            <div className="pub-zone-header">
              <div>
                <span className="pub-step-badge">🎬 4. Espace Vidéo &amp; Réseaux Sociaux</span>
                <h3 className="pub-zone-title">
                  Intégrer une vidéo (Lien Réseau Social ou Fichier toutes versions)
                </h3>
                <p className="pub-zone-desc">
                  Collez le lien d&apos;une vidéo depuis <strong>YouTube, Facebook, TikTok, Instagram,
                  X/Twitter, Vimeo, Dailymotion, Telegram</strong> (elle s&apos;affichera sur le
                  site exactement comme sur le réseau social) <strong>ou</strong> importez un
                  fichier vidéo (MP4, WebM, MOV, OGG, MKV, 3GP…).
                </p>
              </div>
              {videoUrl && (
                <button
                  type="button"
                  className="btn-light"
                  style={{ padding: "6px 11px", fontSize: 11.5 }}
                  onClick={() => {
                    setVideoUrl("");
                    setVideoTitle("");
                    if (videoInputRef.current) videoInputRef.current.value = "";
                  }}
                >
                  ✕ Retirer la vidéo
                </button>
              )}
            </div>

            <input
              ref={videoInputRef}
              type="file"
              accept="video/*,.mp4,.m4v,.webm,.mov,.ogv,.ogg,.mkv,.3gp,.avi,.mpeg,.mpg"
              style={{ display: "none" }}
              onChange={(event) => void handleVideoFile(event.target.files?.[0])}
            />

            <div className="form-2col">
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Lien vidéo Réseau Social (YouTube, Facebook, TikTok, Instagram, X…) ou code embed
                <input
                  className="field"
                  style={{ marginTop: 5, marginBottom: 0 }}
                  type="text"
                  value={videoUrl}
                  onChange={(event) => void handleSocialVideoPaste(event.target.value)}
                  placeholder="Collez ici le lien de la vidéo (ex: https://www.facebook.com/... ou https://youtu.be/...)"
                />
              </label>

              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Titre / Légende de la vidéo (optionnel)
                <input
                  className="field"
                  style={{ marginTop: 5, marginBottom: 0 }}
                  type="text"
                  value={videoTitle}
                  onChange={(event) => setVideoTitle(event.target.value)}
                  placeholder="Ex : Reportage vidéo en direct du terrain"
                />
              </label>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 10,
                marginTop: 12,
              }}
            >
              <button
                type="button"
                className="btn-navy"
                style={{ padding: "9px 15px", fontSize: 12 }}
                disabled={videoProgress !== null}
                onClick={() => videoInputRef.current?.click()}
              >
                {videoProgress !== null
                  ? `Téléversement vidéo (${videoProgress}%)…`
                  : "📹 Importer un fichier vidéo (MP4, WebM, MOV, toutes versions)"}
              </button>
              {resolvingSocial && (
                <span style={{ fontSize: 12, color: "#077EC0", fontWeight: 700 }}>
                  Résolution du lien court réseau social…
                </span>
              )}
              {parsedVideo && (
                <span style={{ fontSize: 12, color: "#047857", fontWeight: 700 }}>
                  ✓ Détecté : {parsedVideo.platform}
                </span>
              )}
            </div>

            {videoUrl.trim() && (
              <div style={{ marginTop: 14 }}>
                <VideoEmbedPlayer url={videoUrl} title={videoTitle || title} poster={image} />
              </div>
            )}
          </section>

          {/* ZONE 5 : ESPACE DE PUBLICATION AUDIO (MP3, MP4/M4A, WAV/WAVE & TOUTES VERSIONS) */}
          <section className="pub-zone">
            <div className="pub-zone-header">
              <div>
                <span className="pub-step-badge">🎙️ 5. Espace Audio (MP3, MP4, WAV &amp; toutes versions)</span>
                <h3 className="pub-zone-title">
                  Joindre un enregistrement audio, podcast ou déclaration vocale
                </h3>
                <p className="pub-zone-desc">
                  Importez n&apos;importe quel format audio : <strong>MP3, MP4 / M4A, WAV / WAVE,
                  OGG, OPUS, AAC, FLAC, WEBM, AMR, AIFF, WMA</strong>, ou collez un lien audio /
                  SoundCloud / Spotify.
                </p>
              </div>
              {audioUrl && (
                <button
                  type="button"
                  className="btn-light"
                  style={{ padding: "6px 11px", fontSize: 11.5 }}
                  onClick={() => {
                    setAudioUrl("");
                    setAudioTitle("");
                    if (audioInputRef.current) audioInputRef.current.value = "";
                  }}
                >
                  ✕ Retirer l&apos;audio
                </button>
              )}
            </div>

            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*,video/mp4,.mp3,.mp4,.m4a,.m4b,.wav,.wave,.ogg,.oga,.opus,.aac,.flac,.webm,.amr,.3gp,.aif,.aiff,.wma"
              style={{ display: "none" }}
              onChange={(event) => void handleAudioFile(event.target.files?.[0])}
            />

            <div className="form-2col">
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Lien audio (ou fichier importé automatiquement ci-dessous)
                <input
                  className="field"
                  style={{ marginTop: 5, marginBottom: 0 }}
                  type="text"
                  value={audioUrl}
                  onChange={(event) => setAudioUrl(event.target.value)}
                  placeholder="Importez un fichier MP3/MP4/WAV ou collez un lien audio…"
                />
              </label>

              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Titre de l&apos;extrait audio / intervenant
                <input
                  className="field"
                  style={{ marginTop: 5, marginBottom: 0 }}
                  type="text"
                  value={audioTitle}
                  onChange={(event) => setAudioTitle(event.target.value)}
                  placeholder="Ex : Déclaration audio / Bulletin vocal en Tamasheq & Français"
                />
              </label>
            </div>

            <div style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn-navy"
                style={{ padding: "9px 15px", fontSize: 12 }}
                disabled={audioProgress !== null}
                onClick={() => audioInputRef.current?.click()}
              >
                {audioProgress !== null
                  ? `Téléversement audio (${audioProgress}%)…`
                  : "🎵 Importer un fichier Audio (MP3, MP4/M4A, WAV/WAVE, OGG, AAC, FLAC…)"}
              </button>
            </div>

            {audioUrl.trim() && (
              <div style={{ marginTop: 14 }}>
                <AudioEmbedPlayer url={audioUrl} title={audioTitle || title} subtitle={author} />
              </div>
            )}
          </section>

          {/* PARAMÈTRES COMPLÉMENTAIRES & VALIDATION */}
          <section className="pub-zone">
            <div className="pub-zone-header">
              <div>
                <span className="pub-step-badge">⚙️ Signature &amp; Mise en avant</span>
                <h3 className="pub-zone-title">Lieu, auteur, étiquettes et mise à la Une</h3>
              </div>
            </div>

            <div className="form-2col">
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Lieu / Région de l&apos;information
                <input
                  className="field"
                  style={{ marginTop: 5, marginBottom: 0 }}
                  type="text"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  placeholder="Algérie"
                />
              </label>

              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Auteur / Rédaction
                <input
                  className="field"
                  style={{ marginTop: 5, marginBottom: 0 }}
                  type="text"
                  value={author}
                  onChange={(event) => setAuthor(event.target.value)}
                  placeholder="Rédaction ZEINI CANAL INFO"
                />
              </label>
            </div>

            <div className="form-2col" style={{ marginTop: 10 }}>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Date / Heure affichée
                <div style={{ display: "flex", gap: 6, marginTop: 5 }}>
                  <input
                    className="field"
                    style={{ marginBottom: 0, flex: 1 }}
                    type="text"
                    value={publishedAt}
                    onChange={(event) => setPublishedAt(event.target.value)}
                    placeholder="À l'instant"
                  />
                  <button
                    type="button"
                    className="btn-light"
                    style={{ padding: "8px 11px", fontSize: 11, whiteSpace: "nowrap" }}
                    onClick={() => setPublishedAt(formatFrenchDateNow())}
                  >
                    📅 Maintenant
                  </button>
                </div>
              </label>

              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Temps de lecture (calculé automatiquement si vide)
                <input
                  className="field"
                  style={{ marginTop: 5, marginBottom: 0 }}
                  type="text"
                  value={readTime}
                  onChange={(event) => setReadTime(event.target.value)}
                  placeholder={estimatedReadTime}
                />
              </label>
            </div>

            <div className="form-2col" style={{ marginTop: 10 }}>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Étiquettes / Mots-clés (séparés par des virgules)
                <input
                  className="field"
                  style={{ marginTop: 5, marginBottom: 0 }}
                  type="text"
                  value={tagsText}
                  onChange={(event) => setTagsText(event.target.value)}
                  placeholder="Algérie, Actualité, Sahara"
                />
              </label>

              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Statut de publication
                <select
                  className="field"
                  style={{ marginTop: 5, marginBottom: 0 }}
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as "published" | "pending" | "archived")
                  }
                >
                  <option value="published">🟢 Publié en ligne immédiatement</option>
                  <option value="pending">🔴 Mettre dans « Articles à valider »</option>
                  <option value="archived">🗄️ Enregistrer dans « Archives publiques »</option>
                </select>
              </label>
            </div>

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginTop: 12,
                padding: "12px 14px",
                borderRadius: 12,
                background: featured ? "rgba(2,155,224,0.1)" : "#F8FAFC",
                border: `1px solid ${featured ? "#029BE0" : "#E2E8F0"}`,
                fontSize: 13,
                fontWeight: 800,
                color: "#062A4E",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={featured}
                onChange={(event) => setFeatured(event.target.checked)}
              />
              <span>
                ⭐ Placer cet article « À LA UNE » (en tête de la page d&apos;accueil)
              </span>
            </label>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                marginTop: 20,
                paddingTop: 16,
                borderTop: "1px solid #E2E8F0",
              }}
            >
              <span style={{ fontSize: 12, color: "#64748B", fontWeight: 600 }}>
                Photo + Chapeau + Détails écrits sont vérifiés avant mise en ligne.
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                {onCancel && (
                  <button type="button" className="btn-light" onClick={onCancel}>
                    Annuler
                  </button>
                )}
                <button
                  type="submit"
                  className="live-cta"
                  style={{ padding: "13px 22px", fontSize: 13.5 }}
                  disabled={saving || isUploadingAny}
                >
                  {saving
                    ? "Publication en cours…"
                    : editingId
                      ? "💾 Enregistrer les modifications"
                      : "🚀 Publier l'information sur le site"}
                </button>
              </div>
            </div>
          </section>
        </form>

        {/* APERÇU EN DIRECT COMPLET */}
        {showPreview && (
          <aside className="pub-preview-card" aria-label="Aperçu en direct de l'article">
            <div className="pub-preview-head">
              <span>👁 APERÇU EN DIRECT SUR LE SITE</span>
              <span style={{ color: "#7DD3FC" }}>{featured ? "À LA UNE" : "ACTUALITÉ"}</span>
            </div>
            <div style={{ padding: 18 }}>
              <div className="sec-kicker">
                {rubric}
                {selectedType ? ` • ${selectedType.icon} ${selectedType.name}` : ""}
              </div>
              <h3
                style={{
                  fontSize: 19,
                  fontWeight: 800,
                  color: "#062A4E",
                  lineHeight: 1.3,
                  marginTop: 6,
                }}
              >
                {title.trim() || "Le titre de votre information s'affichera ici"}
              </h3>
              <p
                style={{
                  marginTop: 9,
                  fontSize: 13.5,
                  color: "#334155",
                  lineHeight: 1.55,
                  paddingLeft: 10,
                  borderLeft: "3px solid #029BE0",
                  fontWeight: 600,
                }}
              >
                {subtitle.trim() ||
                  "Le chapeau de votre article (résumé d'accroche) apparaîtra ici."}
              </p>

              <div className="art-meta" style={{ marginTop: 10 }}>
                {author.trim() || "Rédaction ZEINI CANAL INFO"} • {location.trim() || "Algérie"} •{" "}
                {publishedAt.trim() || "À l'instant"} • {readTime.trim() || estimatedReadTime}
              </div>

              <figure
                style={{
                  margin: "12px 0",
                  borderRadius: 12,
                  overflow: "hidden",
                  border: "1px solid #E2E8F0",
                  background: imageFit === "contain" ? "#0F172A" : "#F5F5F5",
                }}
              >
                {image ? (
                  <img
                    src={image}
                    alt={title || "Aperçu"}
                    style={{
                      width: "100%",
                      aspectRatio: imageFit === "natural" ? undefined : "16 / 10",
                      objectFit: imageFit === "contain" ? "contain" : "cover",
                      display: "block",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      aspectRatio: "16 / 10",
                      display: "grid",
                      placeItems: "center",
                      color: "#64748B",
                      fontSize: 12,
                      fontWeight: 700,
                      padding: 16,
                      textAlign: "center",
                    }}
                  >
                    📷 Emplacement de la photo obligatoire
                  </div>
                )}
                {imageCaption.trim() && (
                  <figcaption
                    style={{
                      padding: "8px 12px",
                      fontSize: 11.5,
                      color: "#475569",
                      fontStyle: "italic",
                      background: "#F5F5F5",
                    }}
                  >
                    {imageCaption}
                  </figcaption>
                )}
              </figure>

              {audioUrl.trim() && (
                <div style={{ margin: "12px 0" }}>
                  <AudioEmbedPlayer url={audioUrl} title={audioTitle || title} subtitle={author} />
                </div>
              )}

              {videoUrl.trim() && (
                <div style={{ margin: "12px 0" }}>
                  <VideoEmbedPlayer url={videoUrl} title={videoTitle || title} poster={image} />
                </div>
              )}

              <div style={{ marginTop: 14 }}>
                {paragraphs.length > 0 ? (
                  paragraphs.map((paragraph, idx) => (
                    <p
                      key={idx}
                      className="editorial-p"
                      style={{ fontSize: 15.5, marginBottom: 12 }}
                    >
                      {paragraph}
                    </p>
                  ))
                ) : (
                  <p style={{ fontSize: 13, color: "#94A3B8", fontStyle: "italic" }}>
                    Les détails écrits de l&apos;article s&apos;afficheront ici…
                  </p>
                )}
              </div>

              {tags.length > 0 && (
                <div className="modal-tags">
                  {tags.map((tag) => (
                    <span className="modal-tag" key={tag}>
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
