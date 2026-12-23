"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AudioEmbedPlayer, VideoEmbedPlayer } from "@/components/MediaEmbed";
import {
  formatDurationLabel,
  resolveSocialVideoUrl,
  uploadMediaFileToSite,
} from "@/lib/client-upload";
import { getAutoThumbnailForVideoUrl } from "@/lib/media-embed";

type Row = Record<string, unknown> & { id: string | number };

const RUBRICS = [
  "Tout",
  "À la Une",
  "Actualité locale",
  "Actualité régionale",
  "Actualité nationale",
  "Actualité internationale",
  "Société",
  "Politique",
  "Économie",
  "Éducation",
  "Culture",
  "Sécurité",
  "Environnement",
  "Développement",
];

async function api(path: string, init?: RequestInit) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok || !payload?.ok) {
    throw new Error(String(payload?.error ?? `HTTP ${response.status}`));
  }
  return payload;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
      {label}
      <div style={{ marginTop: 4 }}>{children}</div>
    </label>
  );
}

/**
 * Page dédiée à la publication des VIDÉOS (fichier ou lien réseau social)
 * et des AUDIOS (MP3, MP4/M4A, WAV/WAVE…), séparée de la publication d'articles.
 */
export default function MediaPublisher() {
  const [sub, setSub] = useState<"video" | "audio">("video");
  const [rows, setRows] = useState<Row[]>([]);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [editing, setEditing] = useState<Row | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [thumbPct, setThumbPct] = useState<number | null>(null);

  const videoFileRef = useRef<HTMLInputElement | null>(null);
  const videoThumbRef = useRef<HTMLInputElement | null>(null);
  const audioFileRef = useRef<HTMLInputElement | null>(null);
  const audioCoverRef = useRef<HTMLInputElement | null>(null);

  const set = (key: string, value: unknown) => setForm((prev) => ({ ...prev, [key]: value }));

  const fetchRows = useCallback(async (which: "video" | "audio") => {
    const payload = await api(which === "video" ? "/api/admin/broadcasts" : "/api/admin/audios");
    return (payload[which === "video" ? "broadcasts" : "audios"] as Row[]) ?? [];
  }, []);

  const load = useCallback(
    async (which: "video" | "audio") => {
      setLoading(true);
      setError(null);
      try {
        setRows(await fetchRows(which));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Chargement impossible.");
      } finally {
        setLoading(false);
      }
    },
    [fetchRows],
  );

  useEffect(() => {
    let cancelled = false;
    fetchRows(sub)
      .then((list) => {
        if (!cancelled) setRows(list);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Chargement impossible.");
      });
    return () => {
      cancelled = true;
    };
  }, [sub, fetchRows]);

  async function uploadVideo(file: File | null | undefined) {
    if (!file) return;
    setError(null);
    setUploadPct(1);
    try {
      const res = await uploadMediaFileToSite(file, "video", (pct) => setUploadPct(pct));
      set("videoUrl", res.url);
      if (!form.title) set("title", file.name.replace(/\.[^.]+$/, ""));
      if (!form.duration && res.durationSec) set("duration", formatDurationLabel(res.durationSec));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de l'import vidéo.");
    } finally {
      setUploadPct(null);
    }
  }

  async function uploadImage(
    file: File | null | undefined,
    field: "thumbnail" | "coverImage",
  ) {
    if (!file) return;
    setError(null);
    setThumbPct(1);
    try {
      const res = await uploadMediaFileToSite(file, "image", (pct) => setThumbPct(pct));
      set(field, res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de l'import de l'image.");
    } finally {
      setThumbPct(null);
    }
  }

  async function uploadAudio(file: File | null | undefined) {
    if (!file) return;
    setError(null);
    setUploadPct(1);
    try {
      const res = await uploadMediaFileToSite(file, "audio", (pct) => setUploadPct(pct));
      set("audioUrl", res.url);
      if (!form.title) set("title", file.name.replace(/\.[^.]+$/, ""));
      if (!form.duration && res.durationSec) set("duration", formatDurationLabel(res.durationSec));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de l'import audio.");
    } finally {
      setUploadPct(null);
    }
  }

  async function pasteVideoUrl(value: string) {
    set("videoUrl", value);
    const trimmed = value.trim();
    if (!trimmed) return;
    let finalUrl = trimmed;
    if (
      trimmed.includes("vm.tiktok.com") ||
      trimmed.includes("vt.tiktok.com") ||
      trimmed.includes("fb.watch") ||
      trimmed.includes("facebook.com/share/")
    ) {
      finalUrl = await resolveSocialVideoUrl(trimmed);
      set("videoUrl", finalUrl);
    }
    const auto = getAutoThumbnailForVideoUrl(finalUrl);
    if (auto && !form.thumbnail) set("thumbnail", auto);
  }

  async function save() {
    setError(null);
    setNotice(null);
    try {
      if (sub === "video") {
        const payload = {
          ...form,
          keyPoints:
            typeof form.keyPoints === "string"
              ? String(form.keyPoints)
                  .split("\n")
                  .filter(Boolean)
              : form.keyPoints,
          isLive: Boolean(form.isLive),
        };
        if (editing) {
          await api(`/api/admin/broadcasts/${editing.id}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          });
        } else {
          await api("/api/admin/broadcasts", { method: "POST", body: JSON.stringify(payload) });
        }
      } else {
        const payload = { ...form, isRadioLive: Boolean(form.isRadioLive) };
        if (editing) {
          await api(`/api/admin/audios/${editing.id}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          });
        } else {
          await api("/api/admin/audios", { method: "POST", body: JSON.stringify(payload) });
        }
      }
      setNotice("Publication enregistrée sur le site.");
      setEditing(null);
      setForm({});
      await load(sub);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    }
  }

  async function remove(row: Row) {
    if (!window.confirm("Supprimer cette publication ?")) return;
    try {
      await api(`/api/admin/${sub === "video" ? "broadcasts" : "audios"}/${row.id}`, {
        method: "DELETE",
      });
      setNotice("Supprimé.");
      await load(sub);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div className="form-card" style={{ background: "linear-gradient(135deg,#062A4E,#0B5C98)", color: "#FFFFFF", border: "none" }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: "#7DD3FC", letterSpacing: "0.08em" }}>
          🎬 VIDÉO &amp; PODCAST — PAGE DÉDIÉE
        </div>
        <h2 style={{ fontSize: 21, fontWeight: 800, marginTop: 4 }}>
          Publier vos vidéos (fichier ou lien réseau social) et vos audios
        </h2>
        <p style={{ fontSize: 13, color: "#E0F2FE", marginTop: 4 }}>
          Cette page est indépendante de la publication d&apos;articles : collez un lien YouTube,
          Facebook, TikTok, Instagram, X… ou importez un fichier (vidéo MP4/WebM/MOV, audio
          MP3/MP4/WAV…).
        </p>
        <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          <button
            type="button"
            className={sub === "video" ? "live-cta" : "btn-light"}
            onClick={() => {
              setSub("video");
              setEditing(null);
              setForm({});
            }}
          >
            🎬 Vidéos ({sub === "video" ? rows.length : "…"})
          </button>
          <button
            type="button"
            className={sub === "audio" ? "live-cta" : "btn-light"}
            onClick={() => {
              setSub("audio");
              setEditing(null);
              setForm({});
            }}
          >
            🎙️ Audios / Podcasts ({sub === "audio" ? rows.length : "…"})
          </button>
        </div>
      </div>

      {error && <p className="form-status err">⚠ {error}</p>}
      {notice && <p className="form-status ok">✓ {notice}</p>}
      {loading && <p style={{ fontSize: 13, color: "#64748B" }}>Chargement…</p>}

      <div className="form-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <h3 style={{ fontSize: 16, fontWeight: 800 }}>
            {editing ? "Modifier" : sub === "video" ? "Nouvelle vidéo" : "Nouvel audio"}
          </h3>
          <button
            type="button"
            className="btn-light"
            onClick={() => {
              setEditing(null);
              setForm({});
            }}
          >
            + Nouveau
          </button>
        </div>

        <div style={{ display: "grid", gap: 12, marginTop: 14 }}>
          {sub === "video" ? (
            <>
              <input ref={videoFileRef} type="file" accept="video/*,.mp4,.m4v,.webm,.mov,.ogv,.ogg,.mkv,.3gp,.avi,.mpeg,.mpg" style={{ display: "none" }} onChange={(e) => void uploadVideo(e.target.files?.[0])} />
              <input ref={videoThumbRef} type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.avif,.gif,.svg,.bmp" style={{ display: "none" }} onChange={(e) => void uploadImage(e.target.files?.[0], "thumbnail")} />

              <Field label="Titre de la vidéo / de l'émission *">
                <input className="field" value={String(form.title ?? "")} onChange={(e) => set("title", e.target.value)} placeholder="Ex : Édition spéciale en direct" />
              </Field>

              <div style={{ padding: 14, borderRadius: 12, background: "#F0F9FF", border: "1px solid #BAE6FD", display: "grid", gap: 10 }}>
                <Field label="Lien vidéo Réseau Social (YouTube, Facebook, TikTok, Instagram, X…) ou fichier importé *">
                  <input className="field" style={{ background: "#FFFFFF", marginBottom: 0 }} value={String(form.videoUrl ?? "")} onChange={(e) => void pasteVideoUrl(e.target.value)} placeholder="Collez ici le lien de la vidéo…" />
                </Field>
                <div>
                  <button type="button" className="btn-navy" style={{ padding: "8px 14px", fontSize: 12 }} disabled={uploadPct !== null} onClick={() => videoFileRef.current?.click()}>
                    {uploadPct !== null ? `Téléversement vidéo (${uploadPct}%)…` : "📹 Importer un fichier vidéo (MP4, WebM, MOV, toutes versions)"}
                  </button>
                </div>
                {Boolean(form.videoUrl) && (
                  <VideoEmbedPlayer url={String(form.videoUrl)} title={String(form.title ?? "Aperçu")} poster={String(form.thumbnail ?? "")} />
                )}
              </div>

              <div className="form-2col">
                <Field label="Nom de l'émission">
                  <input className="field" value={String(form.showName ?? "")} onChange={(e) => set("showName", e.target.value)} placeholder="LE GRAND JOURNAL" />
                </Field>
                <Field label="Durée (EN DIRECT ou 24:15)">
                  <input className="field" value={String(form.duration ?? "")} onChange={(e) => set("duration", e.target.value)} placeholder="EN DIRECT" />
                </Field>
              </div>

              <div className="form-2col">
                <Field label="Présentateur / Source">
                  <input className="field" value={String(form.presenter ?? "")} onChange={(e) => set("presenter", e.target.value)} placeholder="Rédaction ZEINI CANAL INFO" />
                </Field>
                <Field label="Rubrique">
                  <select className="field" value={String(form.rubric ?? RUBRICS[0])} onChange={(e) => set("rubric", e.target.value)}>
                    {RUBRICS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </Field>
              </div>

              <Field label="Image miniature / couverture (toutes dimensions)">
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <input className="field" style={{ flex: 1, minWidth: 220, marginBottom: 0 }} value={String(form.thumbnail ?? "")} onChange={(e) => set("thumbnail", e.target.value)} placeholder="https://… ou importez" />
                  <button type="button" className="btn-light" style={{ padding: "8px 14px", fontSize: 12 }} disabled={thumbPct !== null} onClick={() => videoThumbRef.current?.click()}>
                    {thumbPct !== null ? `Image (${thumbPct}%)…` : "🖼️ Importer une image"}
                  </button>
                </div>
              </Field>

              <Field label="Résumé">
                <textarea className="field" rows={3} value={String(form.summary ?? "")} onChange={(e) => set("summary", e.target.value)} />
              </Field>
              <Field label="Points clés (un par ligne)">
                <textarea className="field" rows={3} value={Array.isArray(form.keyPoints) ? (form.keyPoints as string[]).join("\n") : String(form.keyPoints ?? "")} onChange={(e) => set("keyPoints", e.target.value)} />
              </Field>
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 800 }}>
                <input type="checkbox" checked={Boolean(form.isLive)} onChange={(e) => set("isLive", e.target.checked)} />
                🔴 Afficher comme Diffusion EN DIRECT
              </label>
            </>
          ) : (
            <>
              <input ref={audioFileRef} type="file" accept="audio/*,video/mp4,.mp3,.mp4,.m4a,.m4b,.wav,.wave,.ogg,.oga,.opus,.aac,.flac,.webm,.amr,.3gp,.aif,.aiff,.wma" style={{ display: "none" }} onChange={(e) => void uploadAudio(e.target.files?.[0])} />
              <input ref={audioCoverRef} type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.avif,.gif,.svg,.bmp" style={{ display: "none" }} onChange={(e) => void uploadImage(e.target.files?.[0], "coverImage")} />

              <Field label="Titre du bulletin audio / podcast / émission *">
                <input className="field" value={String(form.title ?? "")} onChange={(e) => set("title", e.target.value)} placeholder="Ex : Journal parlé du soir" />
              </Field>

              <div style={{ padding: 14, borderRadius: 12, background: "#F5F3FF", border: "1px solid #DDD6FE", display: "grid", gap: 10 }}>
                <Field label="Fichier ou lien Audio (MP3, MP4/M4A, WAV/WAVE, OGG, AAC, FLAC…) *">
                  <input className="field" style={{ background: "#FFFFFF", marginBottom: 0 }} value={String(form.audioUrl ?? "")} onChange={(e) => set("audioUrl", e.target.value)} placeholder="Importez un fichier audio ou collez un lien…" />
                </Field>
                <div>
                  <button type="button" className="btn-navy" style={{ padding: "8px 14px", fontSize: 12 }} disabled={uploadPct !== null} onClick={() => audioFileRef.current?.click()}>
                    {uploadPct !== null ? `Téléversement audio (${uploadPct}%)…` : "🎵 Importer un fichier Audio (MP3, MP4, WAV, WAVE, OGG, AAC, FLAC…)"}
                  </button>
                </div>
                {Boolean(form.audioUrl) && (
                  <AudioEmbedPlayer url={String(form.audioUrl)} title={String(form.title ?? "Aperçu audio")} subtitle={String(form.speaker ?? "")} />
                )}
              </div>

              <div className="form-2col">
                <Field label="Intervenant / Journaliste">
                  <input className="field" value={String(form.speaker ?? "")} onChange={(e) => set("speaker", e.target.value)} placeholder="Rédaction ZEINI CANAL INFO" />
                </Field>
                <Field label="Rubrique">
                  <select className="field" value={String(form.rubric ?? RUBRICS[0])} onChange={(e) => set("rubric", e.target.value)}>
                    {RUBRICS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="form-2col">
                <Field label="Durée (automatique à l'import)">
                  <input className="field" value={String(form.duration ?? "")} onChange={(e) => set("duration", e.target.value)} placeholder="08:45" />
                </Field>
                <Field label="Image / Pochette (toutes dimensions)">
                  <div style={{ display: "flex", gap: 6 }}>
                    <input className="field" style={{ flex: 1, marginBottom: 0 }} value={String(form.coverImage ?? "")} onChange={(e) => set("coverImage", e.target.value)} placeholder="https://… ou importer" />
                    <button type="button" className="btn-light" style={{ padding: "8px 11px", fontSize: 12 }} disabled={thumbPct !== null} onClick={() => audioCoverRef.current?.click()}>
                      {thumbPct !== null ? `${thumbPct}%` : "🖼️"}
                    </button>
                  </div>
                </Field>
              </div>

              <Field label="Description / Résumé">
                <textarea className="field" rows={2} value={String(form.description ?? "")} onChange={(e) => set("description", e.target.value)} />
              </Field>
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 800 }}>
                <input type="checkbox" checked={Boolean(form.isRadioLive)} onChange={(e) => set("isRadioLive", e.target.checked)} />
                📻 Définir comme Flux Radio Principal (bouton « Radio » du site)
              </label>
            </>
          )}

          <div>
            <button type="button" className="live-cta" disabled={uploadPct !== null || thumbPct !== null} onClick={() => void save()}>
              {editing ? "💾 Enregistrer les modifications" : "🚀 Publier sur le site"}
            </button>
          </div>
        </div>
      </div>

      <div className="form-card">
        <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>
          {sub === "video" ? "Vidéos publiées" : "Audios publiés"} ({rows.length})
        </h3>
        <div style={{ display: "grid", gap: 8 }}>
          {rows.map((row) => (
            <div
              key={String(row.id)}
              style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, border: "1px solid #E2E8F0", borderRadius: 12, padding: "10px 12px", background: "#F8FAFC" }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: "#062A4E" }}>{String(row.title)}</div>
                <div style={{ fontSize: 11, color: "#64748B" }}>
                  {sub === "video"
                    ? `${String(row.showName)} • ${String(row.duration)}${row.videoUrl ? " • 🎬 Vidéo active" : ""}`
                    : `${String(row.speaker)} • ${String(row.duration || "Audio")}${row.isRadioLive ? " • 📻 Radio principale" : ""}`}
                </div>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className="btn-light" style={{ padding: "7px 12px", fontSize: 12 }} onClick={() => { setEditing(row); setForm({ ...row }); }}>
                  Modifier
                </button>
                <button type="button" className="btn-navy" style={{ padding: "7px 12px", fontSize: 12 }} onClick={() => void remove(row)}>
                  Supprimer
                </button>
              </div>
            </div>
          ))}
          {rows.length === 0 && <p style={{ fontSize: 13, color: "#64748B" }}>Aucune publication.</p>}
        </div>
      </div>
    </div>
  );
}
