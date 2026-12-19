"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type { ArticleRow, ArticleTypeRow } from "@/lib/site-types";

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

function compressPhotoFile(
  file: File,
): Promise<{ dataUrl: string; width: number; height: number; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Veuillez sélectionner un fichier image (JPG, PNG ou WEBP)."));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      reject(new Error("Fichier trop volumineux (maximum 15 Mo avant compression)."));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxWidth = 1280;
      const maxHeight = 850;
      let { width, height } = img;
      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Impossible de préparer l'image sur cet appareil."));
        return;
      }

      ctx.fillStyle = "#F5F5F5";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      const qualities = [0.82, 0.72, 0.62, 0.5];
      let dataUrl = canvas.toDataURL("image/jpeg", qualities[0]);
      for (let i = 1; i < qualities.length && dataUrl.length > 420_000; i += 1) {
        dataUrl = canvas.toDataURL("image/jpeg", qualities[i]);
      }

      const sizeKb = Math.max(1, Math.round((dataUrl.length * 0.75) / 1024));
      resolve({ dataUrl, width, height, sizeKb });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Impossible de lire cette photo. Essayez une autre image JPG ou PNG."));
    };
    img.src = objectUrl;
  });
}

function formatFrenchDateNow(): string {
  try {
    const formatted = new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date());
    return formatted;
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const detailsRef = useRef<HTMLTextAreaElement | null>(null);

  const [title, setTitle] = useState(initialArticle?.title ?? "");
  const [rubric, setRubric] = useState(initialArticle?.rubric ?? EDITORIAL_RUBRICS[0]);
  const [typeId, setTypeId] = useState<string>(
    initialArticle?.typeId != null ? String(initialArticle.typeId) : types[0]?.id != null ? String(types[0].id) : "",
  );
  const [image, setImage] = useState(initialArticle?.image ?? "");
  const [imageUrlInput, setImageUrlInput] = useState(
    initialArticle?.image && !initialArticle.image.startsWith("data:") ? initialArticle.image : "",
  );
  const [imageMeta, setImageMeta] = useState<string | null>(null);
  const [imageCaption, setImageCaption] = useState(initialArticle?.imageCaption ?? "");
  const [subtitle, setSubtitle] = useState(initialArticle?.subtitle ?? "");
  const [detailsText, setDetailsText] = useState(
    Array.isArray(initialArticle?.content) ? initialArticle.content.join("\n\n") : "",
  );
  const [author, setAuthor] = useState(initialArticle?.author ?? "Rédaction ZEINI CANAL INFO");
  const [location, setLocation] = useState(initialArticle?.location ?? "Algérie");
  const [publishedAt, setPublishedAt] = useState(initialArticle?.publishedAt ?? "À l'instant");
  const [readTime, setReadTime] = useState(initialArticle?.readTime ?? "");
  const [tagsText, setTagsText] = useState(
    Array.isArray(initialArticle?.tags) ? initialArticle.tags.join(", ") : "",
  );
  const [featured, setFeatured] = useState<boolean>(initialArticle?.featured ?? true);
  const [publishedOrder, setPublishedOrder] = useState<number>(initialArticle?.publishedOrder ?? 1);

  const [showPreview, setShowPreview] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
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

  async function handlePhotoFile(file: File | null | undefined) {
    if (!file) return;
    setProcessingPhoto(true);
    setError(null);
    try {
      const result = await compressPhotoFile(file);
      setImage(result.dataUrl);
      setImageUrlInput("");
      setImageMeta(`${result.width}×${result.height} px • ~${result.sizeKb} Ko`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'importer cette photo.");
    } finally {
      setProcessingPhoto(false);
    }
  }

  function applyImageUrl(urlValue: string) {
    setImageUrlInput(urlValue);
    const trimmed = urlValue.trim();
    if (trimmed) {
      setImage(trimmed);
      setImageMeta("Lien externe");
    } else if (!image.startsWith("data:")) {
      setImage("");
      setImageMeta(null);
    }
  }

  function clearPhoto() {
    setImage("");
    setImageUrlInput("");
    setImageMeta(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function insertNewParagraph() {
    const next = detailsText.trim()
      ? `${detailsText.replace(/\s+$/, "")}\n\n`
      : "";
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
    setImageMeta(null);
    setImageCaption("");
    setSubtitle("");
    setDetailsText("");
    setTagsText("");
    setReadTime("");
    setPublishedAt("À l'instant");
    setFeatured(true);
    setPublishedOrder(1);
    setError(null);
    setSavedArticle(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSavedArticle(null);

    if (!title.trim()) {
      setError("Veuillez saisir le titre de l'article / de l'information.");
      return;
    }
    if (!image.trim()) {
      setError("Veuillez ajouter une photo dans la « Place de la photo » (import ou lien URL).");
      return;
    }
    if (!subtitle.trim()) {
      setError("Veuillez rédiger le chapeau de l'article dans la « Place du chapeau ».");
      return;
    }
    if (paragraphs.length === 0) {
      setError("Veuillez saisir les détails de l'article (au moins un paragraphe).");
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
      {/* Bandeau supérieur du studio de publication */}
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
              ✍️ SALLE DE RÉDACTION • PROPRIÉTAIRE &amp; ADMINISTRATEURS
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>
              {editingId
                ? "Modifier l'article / l'information"
                : "Page de publication des articles & informations"}
            </h2>
            <p style={{ fontSize: 13, color: "#E0F2FE", marginTop: 4 }}>
              Renseignez le titre, la <strong>photo</strong>, le <strong>chapeau</strong> et les{" "}
              <strong>détails complets</strong> pour publier immédiatement sur ZEINI CANAL INFO.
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
                « {savedArticle.title} » est maintenant en ligne sur ZEINI CANAL INFO.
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
          {/* EN-TÊTE : TITRE & CLASSEMENT */}
          <section className="pub-zone">
            <div className="pub-zone-header">
              <div>
                <span className="pub-step-badge">📰 Identification &amp; Classement</span>
                <h3 className="pub-zone-title">Titre et catégorie de l&apos;information</h3>
                <p className="pub-zone-desc">
                  Donnez un titre clair et choisissez le type d&apos;information ainsi que sa rubrique.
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
                placeholder="Ex : Inauguration d'une nouvelle station solaire hydraulique dans le Grand Sud…"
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

          {/* ZONE 1 : LA PLACE DE LA PHOTO */}
          <section className="pub-zone">
            <div className="pub-zone-header">
              <div>
                <span className="pub-step-badge">📷 1. Place de la photo</span>
                <h3 className="pub-zone-title">Photo principale de l&apos;article</h3>
                <p className="pub-zone-desc">
                  Importez une photo directement depuis votre téléphone / ordinateur (compression HD
                  automatique) ou collez le lien d&apos;une image en ligne.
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
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              style={{ display: "none" }}
              onChange={(event) => void handlePhotoFile(event.target.files?.[0])}
            />

            {!image ? (
              <div
                className={`pub-photo-dropzone${dragging ? " dragging" : ""}`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  void handlePhotoFile(event.dataTransfer.files?.[0]);
                }}
              >
                <div style={{ fontSize: 36, marginBottom: 8 }}>🖼️</div>
                <div style={{ fontSize: 14.5, fontWeight: 800, color: "#062A4E" }}>
                  {processingPhoto
                    ? "Préparation et optimisation de la photo…"
                    : "Cliquez ici ou glissez-déposez la photo de l'article"}
                </div>
                <p style={{ fontSize: 12, color: "#64748B", marginTop: 4 }}>
                  Formats acceptés : JPG, PNG, WEBP (depuis votre galerie mobile ou ordinateur)
                </p>
                <button
                  type="button"
                  className="btn-navy"
                  style={{ marginTop: 12, padding: "9px 16px", fontSize: 12 }}
                  onClick={(event) => {
                    event.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                >
                  📁 Choisir une photo sur mon appareil
                </button>
              </div>
            ) : (
              <div>
                <div className="pub-photo-preview">
                  <img src={image} alt={title || "Aperçu de la photo de l'article"} />
                </div>
                <div className="pub-photo-actions">
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#334155" }}>
                    Aperçu 16:10 tel qu&apos;affiché sur le site
                  </span>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      className="btn-light"
                      style={{ padding: "7px 12px", fontSize: 12 }}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      🔄 Changer la photo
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

            <div className="form-2col" style={{ marginTop: 14 }}>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                Ou lien direct d&apos;une photo en ligne (https://…)
                <input
                  className="field"
                  style={{ marginTop: 5, marginBottom: 0 }}
                  type="url"
                  value={imageUrlInput}
                  onChange={(event) => applyImageUrl(event.target.value)}
                  placeholder="https://exemple.com/photo-reportage.jpg"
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
                  placeholder="Ex : Rédaction ZEINI CANAL INFO — Reportage sur le terrain"
                />
              </label>
            </div>
          </section>

          {/* ZONE 2 : LA PLACE DU CHAPEAU DE L'ARTICLE */}
          <section className="pub-zone">
            <div className="pub-zone-header">
              <div>
                <span className="pub-step-badge">📝 2. Place du chapeau de l&apos;article</span>
                <h3 className="pub-zone-title">Chapeau (Résumé / Accroche de l&apos;information) *</h3>
                <p className="pub-zone-desc">
                  Rédigez 1 à 3 phrases résumant l&apos;information principale. Ce chapeau apparaît
                  sous le titre à la Une, dans les cartes d&apos;actualités et en tête de l&apos;article.
                </p>
              </div>
            </div>

            <textarea
              className="pub-chapeau-input"
              rows={3}
              value={subtitle}
              onChange={(event) => setSubtitle(event.target.value)}
              placeholder="Saisissez ici le chapeau de l'article : l'idée forte, le contexte immédiat et l'essentiel à retenir pour le lecteur…"
              required
            />
            <div className="pub-counter-row">
              <span>Recommandé : entre 120 et 280 caractères pour une lecture optimale.</span>
              <span>{subtitle.trim().length} caractères</span>
            </div>
          </section>

          {/* ZONE 3 : LA PLACE DES DÉTAILS DE L'ARTICLE */}
          <section className="pub-zone">
            <div className="pub-zone-header">
              <div>
                <span className="pub-step-badge">📖 3. Place des détails de l&apos;article</span>
                <h3 className="pub-zone-title">
                  Détails complets &amp; développement de l&apos;information *
                </h3>
                <p className="pub-zone-desc">
                  Développez tous les faits, témoignages, citations et explications de l&apos;article.
                  Chaque retour à la ligne crée un paragraphe distinct et aéré pour les lecteurs.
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
                "Premier paragraphe : exposez les faits principaux (qui, quoi, où, quand)…\n\nDeuxième paragraphe : développez le contexte, les chiffres clés ou les déclarations recueillies…\n\nTroisième paragraphe : perspectives, suites attendues et impact pour les citoyens…"
              }
              required
            />

            <div className="pub-counter-row">
              <span>
                {paragraphs.length} paragraphe{paragraphs.length > 1 ? "s" : ""} • {wordCount} mot
                {wordCount > 1 ? "s" : ""}
              </span>
              <span>Temps de lecture estimé : {readTime.trim() || estimatedReadTime}</span>
            </div>

            {/* Métadonnées détaillées de l'information */}
            <div
              style={{
                marginTop: 18,
                paddingTop: 16,
                borderTop: "1px solid #E2E8F0",
                display: "grid",
                gap: 12,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 800, color: "#062A4E", textTransform: "uppercase" }}>
                Informations complémentaires de publication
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
                    placeholder="Ex : Algérie, Tamanrasset, Grand Sahara…"
                  />
                </label>

                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                  Auteur / Source rédactionnelle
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

              <div className="form-2col">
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
                      📅 Date actuelle
                    </button>
                  </div>
                </label>

                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                  Temps de lecture (automatique si vide)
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

              <div className="form-2col">
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                  Mots-clés / Étiquettes (séparés par des virgules)
                  <input
                    className="field"
                    style={{ marginTop: 5, marginBottom: 0 }}
                    type="text"
                    value={tagsText}
                    onChange={(event) => setTagsText(event.target.value)}
                    placeholder="Algérie, Reportage, Éducation, Sahara"
                  />
                </label>

                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
                  Ordre de priorité (1 = en premier)
                  <input
                    className="field"
                    style={{ marginTop: 5, marginBottom: 0 }}
                    type="number"
                    min={0}
                    max={999}
                    value={publishedOrder}
                    onChange={(event) => setPublishedOrder(Number(event.target.value))}
                  />
                </label>
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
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
                  ⭐ Placer cet article « À LA UNE » (mis en avant en tête de la page d&apos;accueil)
                </span>
              </label>
            </div>

            {/* Boutons de validation */}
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
                Les champs marqués d&apos;une étoile (*) sont obligatoires.
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                {onCancel && (
                  <button type="button" className="btn-light" onClick={onCancel}>
                    Annuler
                  </button>
                )}
                <button type="submit" className="live-cta" style={{ padding: "13px 22px", fontSize: 13.5 }} disabled={saving || processingPhoto}>
                  {saving
                    ? "Publication en cours…"
                    : editingId
                      ? "💾 Enregistrer les modifications"
                      : "🚀 Publier l'article sur le site"}
                </button>
              </div>
            </div>
          </section>
        </form>

        {/* APERÇU EN DIRECT DE L'ARTICLE */}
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
                {title.trim() || "Le titre de votre article s'affichera ici"}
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
                  "Le chapeau de votre article (résumé d'accroche) apparaîtra ici sous le titre."}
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
                  background: "#F5F5F5",
                }}
              >
                {image ? (
                  <img
                    src={image}
                    alt={title || "Aperçu"}
                    style={{ width: "100%", aspectRatio: "16 / 10", objectFit: "cover" }}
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
                    📷 Emplacement de la photo (16:10)
                  </div>
                )}
                {imageCaption.trim() && (
                  <figcaption
                    style={{
                      padding: "8px 12px",
                      fontSize: 11.5,
                      color: "#475569",
                      fontStyle: "italic",
                    }}
                  >
                    {imageCaption}
                  </figcaption>
                )}
              </figure>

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
                    Les paragraphes détaillés de l&apos;information s&apos;afficheront ici au fur et à
                    mesure de votre saisie…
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
