"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import ArticlePublisher, { type EditableArticle } from "@/components/ArticlePublisher";
import { AudioEmbedPlayer, VideoEmbedPlayer } from "@/components/MediaEmbed";
import ZeiniLogo from "@/components/ZeiniLogo";
import {
  formatDurationLabel,
  resolveSocialVideoUrl,
  uploadMediaFileToSite,
} from "@/lib/client-upload";
import { getAutoThumbnailForVideoUrl } from "@/lib/media-embed";
import type { ArticleTypeRow } from "@/lib/site-types";

type Tab =
  | "overview"
  | "publier"
  | "articles"
  | "images"
  | "broadcasts"
  | "audios"
  | "types"
  | "ticker"
  | "schedule"
  | "tips"
  | "subscribers"
  | "admins";

type AnyRow = Record<string, unknown> & { id: string | number };

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: "overview", label: "Aperçu & Réinitialisation", icon: "📊" },
  { key: "publier", label: "Publier un article", icon: "✍️" },
  { key: "articles", label: "Articles publiés", icon: "📰" },
  { key: "images", label: "Images (Base D1)", icon: "🖼️" },
  { key: "broadcasts", label: "Publier Vidéo / Réseaux", icon: "🎬" },
  { key: "audios", label: "Publier Audio (MP3/WAV/MP4)", icon: "🎙️" },
  { key: "types", label: "Types d'articles", icon: "🏷️" },
  { key: "ticker", label: "Fil continu", icon: "⚡" },
  { key: "schedule", label: "Grille TV", icon: "🕒" },
  { key: "tips", label: "Témoignages", icon: "💬" },
  { key: "subscribers", label: "Abonnés", icon: "📬" },
  { key: "admins", label: "Administrateurs", icon: "👑" },
];

const RUBRICS = [
  "Sahara & Sahel",
  "Société & Nation",
  "Culture & Tifinagh",
  "Économie & Eau",
  "Diaspora & Jeunesse",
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

export default function AdminPanel({
  admin,
}: {
  admin: { id: number; email: string; role: string };
}) {
  const isOwner = admin.role === "owner";
  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [dbConnected, setDbConnected] = useState<boolean | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [demoResetDone, setDemoResetDone] = useState(false);
  const [rows, setRows] = useState<AnyRow[]>([]);
  const [types, setTypes] = useState<ArticleTypeRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<AnyRow | null>(null);
  const [editingArticle, setEditingArticle] = useState<EditableArticle | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});

  // État pour les téléversements vidéo/audio/miniature dans les onglets dédiés
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [thumbPct, setThumbPct] = useState<number | null>(null);
  const videoFileRef = useRef<HTMLInputElement | null>(null);
  const videoThumbRef = useRef<HTMLInputElement | null>(null);
  const audioFileRef = useRef<HTMLInputElement | null>(null);
  const audioCoverRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // État pour le bouton de réinitialisation des tests
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [clearSubsOnReset, setClearSubsOnReset] = useState(false);
  const [resetPending, setResetPending] = useState(false);
  const [ownerNewPassword, setOwnerNewPassword] = useState("");

  const load = useCallback(async (nextTab: Tab) => {
    setLoading(true);
    setError(null);
    try {
      if (nextTab === "overview") {
        const payload = await api("/api/admin/stats");
        setStats(payload.stats as Record<string, number>);
        setDbConnected(payload.dbConnected !== false);
        setDbError(payload.dbError ? String(payload.dbError) : null);
        setDemoResetDone(Boolean(payload.demoReset));
      } else if (nextTab === "publier") {
        const typePayload = await api("/api/admin/types");
        setTypes((typePayload.types as ArticleTypeRow[]) ?? []);
      } else {
        const key =
          nextTab === "articles"
            ? "articles"
            : nextTab === "images"
              ? "images"
              : nextTab === "types"
                ? "types"
              : nextTab === "broadcasts"
                ? "broadcasts"
                : nextTab === "audios"
                  ? "audios"
                  : nextTab === "ticker"
                    ? "ticker"
                    : nextTab === "schedule"
                      ? "schedule"
                      : nextTab === "tips"
                        ? "tips"
                        : nextTab === "admins"
                          ? "admins"
                          : "subscribers";
        const payload = await api(`/api/admin/${nextTab}`);
        setRows((payload[key] as AnyRow[]) ?? []);
        if (nextTab === "articles") {
          const typePayload = await api("/api/admin/types");
          setTypes((typePayload.types as ArticleTypeRow[]) ?? []);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chargement impossible.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api("/api/admin/stats")
      .then((payload) => {
        if (!cancelled) {
          setStats(payload.stats as Record<string, number>);
          setDbConnected(payload.dbConnected !== false);
          setDbError(payload.dbError ? String(payload.dbError) : null);
          setDemoResetDone(Boolean(payload.demoReset));
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Chargement impossible.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function startCreate() {
    setEditing(null);
    setForm({});
  }

  function startEdit(row: AnyRow) {
    setEditing(row);
    setForm({ ...row });
  }

  function switchTab(nextTab: Tab) {
    setTab(nextTab);
    void load(nextTab);
  }

  function openNewArticlePublisher() {
    setEditingArticle(null);
    setNotice(null);
    setError(null);
    switchTab("publier");
  }

  function openEditArticlePublisher(row: AnyRow) {
    setEditingArticle(row as unknown as EditableArticle);
    setNotice(null);
    setError(null);
    switchTab("publier");
  }

  const set = (key: string, value: unknown) => setForm((prev) => ({ ...prev, [key]: value }));

  async function handleBroadcastVideoUpload(file: File | null | undefined) {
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

  async function handleBroadcastThumbUpload(file: File | null | undefined) {
    if (!file) return;
    setError(null);
    setThumbPct(1);
    try {
      const res = await uploadMediaFileToSite(file, "image", (pct) => setThumbPct(pct));
      set("thumbnail", res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de l'import de l'image.");
    } finally {
      setThumbPct(null);
    }
  }

  async function handleStandaloneAudioUpload(file: File | null | undefined) {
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

  async function handleAudioCoverUpload(file: File | null | undefined) {
    if (!file) return;
    setError(null);
    setThumbPct(1);
    try {
      const res = await uploadMediaFileToSite(file, "image", (pct) => setThumbPct(pct));
      set("coverImage", res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de l'import de l'image.");
    } finally {
      setThumbPct(null);
    }
  }

  async function handleGalleryImageUpload(file: File | null | undefined) {
    if (!file) return;
    setError(null);
    setNotice(null);
    setUploadPct(1);
    try {
      await uploadMediaFileToSite(file, "image", (pct) => setUploadPct(pct), {
        title: String(form.title ?? ""),
        caption: String(form.caption ?? ""),
      });
      setForm({});
      setNotice("Image enregistrée dans la table `images` de la base Cloudflare D1.");
      await load("images");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de l'enregistrement de l'image.");
    } finally {
      setUploadPct(null);
      if (galleryInputRef.current) galleryInputRef.current.value = "";
    }
  }

  async function handleSaveExternalImage() {
    setError(null);
    try {
      await api("/api/admin/images", {
        method: "POST",
        body: JSON.stringify({
          url: String(form.url ?? ""),
          title: String(form.title ?? ""),
          caption: String(form.caption ?? ""),
        }),
      });
      setForm({});
      setNotice("Lien d'image enregistré dans la table `images` de la base D1.");
      await load("images");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    }
  }

  async function handleDeleteImage(row: AnyRow) {
    if (!window.confirm("Supprimer cette image de la base de données ?")) return;
    setError(null);
    try {
      await api("/api/admin/images", {
        method: "DELETE",
        body: JSON.stringify({ id: row.id }),
      });
      setNotice("Image supprimée de la base D1.");
      await load("images");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  function selectImageForArticle(row: AnyRow) {
    setEditingArticle({
      image: String(row.url ?? ""),
      imageCaption: String(row.caption ?? ""),
    });
    setNotice(null);
    setError(null);
    switchTab("publier");
  }

  async function handlePasteBroadcastVideoUrl(val: string) {
    set("videoUrl", val);
    const trimmed = val.trim();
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
    const autoThumb = getAutoThumbnailForVideoUrl(finalUrl);
    if (autoThumb && !form.thumbnail) {
      set("thumbnail", autoThumb);
    }
  }

  async function executeResetDemoData() {
    setResetPending(true);
    setError(null);
    setNotice(null);
    try {
      const payload = await api("/api/admin/reset", {
        method: "POST",
        body: JSON.stringify({ confirm: true, clearSubscribers: clearSubsOnReset }),
      });
      setConfirmResetOpen(false);
      setDemoResetDone(true);
      setNotice(String(payload.message ?? "Réinitialisation effectuée avec succès."));
      await load("overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Réinitialisation impossible.");
    } finally {
      setResetPending(false);
    }
  }

  async function save() {
    setError(null);
    try {
      if (tab === "types") {
        if (editing) {
          await api(`/api/admin/types/${editing.id}`, { method: "PUT", body: JSON.stringify(form) });
        } else {
          await api("/api/admin/types", { method: "POST", body: JSON.stringify(form) });
        }
      } else if (tab === "broadcasts") {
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
      } else if (tab === "audios") {
        const payload = {
          ...form,
          isRadioLive: Boolean(form.isRadioLive),
        };
        if (editing) {
          await api(`/api/admin/audios/${editing.id}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          });
        } else {
          await api("/api/admin/audios", { method: "POST", body: JSON.stringify(payload) });
        }
      } else if (tab === "ticker") {
        const payload = { ...form, urgent: Boolean(form.urgent) };
        if (editing) {
          await api(`/api/admin/ticker/${editing.id}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          });
        } else {
          await api("/api/admin/ticker", { method: "POST", body: JSON.stringify(payload) });
        }
      } else if (tab === "schedule") {
        if (editing) {
          await api(`/api/admin/schedule/${editing.id}`, {
            method: "PUT",
            body: JSON.stringify(form),
          });
        } else {
          await api("/api/admin/schedule", { method: "POST", body: JSON.stringify(form) });
        }
      }
      setNotice("Publication enregistrée avec succès.");
      setEditing(null);
      setForm({});
      await load(tab);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    }
  }

  async function remove(row: AnyRow) {
    if (!window.confirm("Supprimer cet élément ?")) return;
    try {
      await api(`/api/admin/${tab}/${row.id}`, { method: "DELETE" });
      setNotice("Supprimé.");
      await load(tab);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  async function patchTip(row: AnyRow, status: string) {
    try {
      await api("/api/admin/tips", {
        method: "PATCH",
        body: JSON.stringify({ id: row.id, status }),
      });
      await load(tab);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action impossible.");
    }
  }

  async function createAdmin() {
    setError(null);
    try {
      await api("/api/admin/admins", { method: "POST", body: JSON.stringify(form) });
      setNotice(
        "Administrateur créé. Il peut maintenant se connecter avec son e-mail et son mot de passe.",
      );
      setForm({});
      await load(tab);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Création impossible.");
    }
  }

  async function changeOwnerPassword() {
    setError(null);
    setNotice(null);
    try {
      const payload = await api("/api/admin/admins", {
        method: "PATCH",
        body: JSON.stringify({ email: admin.email, newPassword: ownerNewPassword }),
      });
      setOwnerNewPassword("");
      setNotice(String(payload.message ?? "Votre mot de passe propriétaire a été mis à jour."));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Modification impossible.");
    }
  }

  async function removeAdmin(row: AnyRow) {
    if (!window.confirm(`Supprimer l'administrateur ${String(row.email)} ?`)) return;
    try {
      await api(`/api/admin/admins/${row.id}`, { method: "DELETE" });
      setNotice("Administrateur supprimé.");
      await load(tab);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  async function removeTipOrSubscriber(row: AnyRow) {
    if (!window.confirm("Supprimer cet élément ?")) return;
    try {
      await api(`/api/admin/${tab}`, { method: "DELETE", body: JSON.stringify({ id: row.id }) });
      await load(tab);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  async function logout() {
    await api("/api/admin/logout", { method: "POST" });
    window.location.reload();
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
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <ZeiniLogo variant="tvbug" gid="zeiniGradAdmin" />
          <div>
            <div style={{ fontSize: 17, fontWeight: 800 }}>Administration ZEINI CANAL INFO</div>
            <div style={{ fontSize: 12, color: "#BAE6FD" }}>
              {isOwner ? "👑 Propriétaire" : "Administrateur"} ({admin.email}) — Région : Algérie
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" className="live-cta" onClick={openNewArticlePublisher}>
            ✍️ Publier un article
          </button>
          <button
            type="button"
            className="btn-light"
            onClick={() => {
              startCreate();
              switchTab("broadcasts");
            }}
          >
            🎬 Publier une vidéo
          </button>
          <button
            type="button"
            className="btn-light"
            onClick={() => {
              startCreate();
              switchTab("audios");
            }}
          >
            🎙️ Publier un audio
          </button>
          <Link className="btn-light" href="/" style={{ textDecoration: "none" }}>
            ← Voir le site
          </Link>
          <button type="button" className="btn-navy" onClick={() => void logout()}>
            Déconnexion
          </button>
        </div>
      </header>

      <nav style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "18px 0" }}>
        {TABS.filter((item) => item.key !== "admins" || isOwner).map((item) => (
          <button
            key={item.key}
            type="button"
            className={`pill-btn${tab === item.key ? " active" : ""}`}
            onClick={() => {
              if (item.key === "publier") {
                setEditingArticle(null);
              }
              startCreate();
              setNotice(null);
              switchTab(item.key);
            }}
          >
            {item.icon} {item.label}
          </button>
        ))}
      </nav>

      {dbConnected !== null && (
        <div
          className="form-card"
          style={{
            marginBottom: 16,
            padding: "12px 16px",
            borderColor: dbConnected ? "#6EE7B7" : "#FCA5A5",
            background: dbConnected ? "#ECFDF5" : "#FEF2F2",
          }}
        >
          {dbConnected ? (
            <div style={{ fontSize: 13, fontWeight: 800, color: "#065F46" }}>
              🟢 Base de données Cloudflare D1 connectée et opérationnelle — toutes vos publications
              (articles, photos, vidéos, audios) sont enregistrées en direct.
            </div>
          ) : (
            <div style={{ color: "#991B1B" }}>
              <div style={{ fontSize: 13.5, fontWeight: 800 }}>
                🔴 Base Cloudflare D1 non connectée sur ce déploiement Vercel
              </div>
              <p style={{ fontSize: 12.5, marginTop: 4, lineHeight: 1.5 }}>
                {dbError}
              </p>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="form-status err" style={{ marginBottom: 12 }}>
          ⚠ {error}
        </p>
      )}
      {notice && (
        <p className="form-status ok" style={{ marginBottom: 12 }}>
          ✓ {notice}
        </p>
      )}
      {loading && <p style={{ fontSize: 13, color: "#64748B" }}>Chargement…</p>}

      {/* ONGLET APERÇU & BOUTON DE RÉINITIALISATION DES TESTS */}
      {!loading && tab === "overview" && (
        <div style={{ display: "grid", gap: 20 }}>
          {/* Accès rapide aux 3 espaces de publication */}
          <div
            className="form-card"
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              borderLeft: "5px solid #029BE0",
            }}
          >
            <div>
              <div className="sec-kicker">✍️ SALLE DE PUBLICATION MULTIMÉDIA</div>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: "#062A4E", marginTop: 4 }}>
                Publier vos informations (Articles écrits + Photos, Vidéos &amp; Audios)
              </h2>
              <p style={{ fontSize: 13, color: "#475569", marginTop: 4, maxWidth: 700 }}>
                Publiez un <strong>article complet</strong> (photo toutes dimensions + chapeau +
                détails écrits + vidéo/audio), une <strong>vidéo / lien réseau social</strong>{" "}
                (YouTube, Facebook, TikTok, Instagram, X…) ou un{" "}
                <strong>audio (MP3, MP4/M4A, WAV/WAVE…)</strong>.
              </p>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button type="button" className="live-cta" onClick={openNewArticlePublisher}>
                ✍️ Nouvel Article complet
              </button>
              <button
                type="button"
                className="btn-navy"
                onClick={() => {
                  startCreate();
                  switchTab("broadcasts");
                }}
              >
                🎬 Nouvelle Vidéo
              </button>
              <button
                type="button"
                className="btn-navy"
                onClick={() => {
                  startCreate();
                  switchTab("audios");
                }}
              >
                🎙️ Nouvel Audio
              </button>
              <button
                type="button"
                className="btn-light"
                onClick={() => {
                  startCreate();
                  switchTab("images");
                }}
              >
                🖼️ Banque d&apos;images D1
              </button>
            </div>
          </div>

          {stats && (
            <div className="articles-grid">
              {[
                ["📰", "Articles publiés", stats.articles ?? 0, "articles"],
                ["🖼️", "Images (Base D1)", stats.images ?? 0, "images"],
                ["🎬", "Vidéos & Réseaux", stats.broadcasts ?? 0, "broadcasts"],
                ["🎙️", "Audios (MP3/WAV/MP4)", stats.audios ?? 0, "audios"],
                ["🏷️", "Types d'articles", stats.types ?? 0, "types"],
                ["📬", "Abonnés", stats.subscribers ?? 0, "subscribers"],
              ].map(([icon, label, value, targetTab]) => (
                <button
                  key={String(label)}
                  type="button"
                  className="form-card"
                  style={{ textAlign: "center", cursor: "pointer" }}
                  onClick={() => switchTab(targetTab as Tab)}
                >
                  <div style={{ fontSize: 30 }}>{icon}</div>
                  <div style={{ fontSize: 30, fontWeight: 800, color: "#062A4E" }}>{value}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#64748B" }}>{label}</div>
                </button>
              ))}
            </div>
          )}

          {/* BOUTON DE RÉINITIALISATION DES EXEMPLES DE TEST (PROPRIÉTAIRE UNIQUEMENT) */}
          {isOwner && (
            <div
              className="form-card"
              style={{
                borderColor: demoResetDone ? "#A7F3D0" : "#FED7AA",
                background: demoResetDone ? "#F0FDF4" : "#FFFBEB",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 14,
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: "0.06em",
                      color: demoResetDone ? "#047857" : "#B45309",
                      textTransform: "uppercase",
                    }}
                  >
                    {demoResetDone
                      ? "✓ SITE PRÊT POUR LES VRAIES PUBLICATIONS"
                      : "🧹 PASSER EN PRODUCTION — EFFACER LES DONNÉES DE TEST"}
                  </div>
                  <h3 style={{ fontSize: 17, fontWeight: 800, color: "#062A4E", marginTop: 4 }}>
                    Réinitialiser les exemples de test et démarrer vos vraies publications
                  </h3>
                  <p style={{ fontSize: 12.5, color: "#475569", marginTop: 4, maxWidth: 720 }}>
                    Ce bouton supprime tous les articles d&apos;exemple, vidéos de démonstration,
                    messages du fil continu, programmes TV et témoignages de test, et empêche leur
                    réapparition automatique.{" "}
                    <strong>
                      Vos comptes administrateurs et les catégories de classement des médias sont
                      conservés.
                    </strong>
                  </p>
                </div>

                {!confirmResetOpen ? (
                  <button
                    type="button"
                    className="btn-navy"
                    style={{ background: "#B91C1C", whiteSpace: "nowrap" }}
                    onClick={() => setConfirmResetOpen(true)}
                  >
                    🧹 Réinitialiser toutes les données de test
                  </button>
                ) : null}
              </div>

              {confirmResetOpen && (
                <div
                  style={{
                    marginTop: 14,
                    padding: 16,
                    borderRadius: 12,
                    background: "#FFFFFF",
                    border: "1px solid #FCA5A5",
                  }}
                >
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: "#991B1B" }}>
                    ⚠ Confirmez-vous la suppression de tous les contenus actuels de test pour
                    démarrer les vraies publications ?
                  </div>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: "#334155",
                      marginTop: 10,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={clearSubsOnReset}
                      onChange={(e) => setClearSubsOnReset(e.target.checked)}
                    />
                    Effacer également la liste des abonnés e-mail de test
                  </label>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 12 }}>
                    <button
                      type="button"
                      className="btn-navy"
                      style={{ background: "#DC2626" }}
                      disabled={resetPending}
                      onClick={() => void executeResetDemoData()}
                    >
                      {resetPending
                        ? "Réinitialisation en cours…"
                        : "✓ Oui, tout réinitialiser et commencer les vraies publications"}
                    </button>
                    <button
                      type="button"
                      className="btn-light"
                      disabled={resetPending}
                      onClick={() => setConfirmResetOpen(false)}
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ONGLET STUDIO DE PUBLICATION D'ARTICLES COMPLETS */}
      {!loading && tab === "publier" && (
        <ArticlePublisher
          key={editingArticle?.id ?? "new"}
          initialArticle={editingArticle}
          types={types}
          onCancel={
            editingArticle
              ? () => {
                  setEditingArticle(null);
                  switchTab("articles");
                }
              : undefined
          }
        />
      )}

      {/* ONGLET LISTE DES ARTICLES PUBLIÉS */}
      {!loading && tab === "articles" && (
        <div className="form-card">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              marginBottom: 16,
            }}
          >
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: "#062A4E" }}>
                Articles &amp; informations publiés ({rows.length})
              </h3>
              <p style={{ fontSize: 12.5, color: "#64748B", marginTop: 2 }}>
                Gérez vos articles (photo, chapeau, détails écrits, vidéo et audio joints).
              </p>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button type="button" className="live-cta" onClick={openNewArticlePublisher}>
                + Publier un nouvel article
              </button>
              <Link className="btn-light" href="/admin/publier" style={{ textDecoration: "none" }}>
                Page /admin/publier ↗
              </Link>
            </div>
          </div>

          <div style={{ display: "grid", gap: 10 }}>
            {rows.map((row) => {
              const typeObj = types.find((t) => t.id === Number(row.typeId));
              return (
                <div
                  key={String(row.id)}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    border: "1px solid #E2E8F0",
                    borderRadius: 14,
                    padding: 12,
                    background: "#F8FAFC",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 240 }}>
                    {row.image ? (
                      <img
                        src={String(row.image)}
                        alt=""
                        style={{
                          width: 96,
                          height: 64,
                          objectFit: "cover",
                          borderRadius: 9,
                          background: "#062A4E",
                          flexShrink: 0,
                        }}
                      />
                    ) : null}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 4 }}>
                        {Boolean(row.featured) && (
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              padding: "2px 7px",
                              borderRadius: 5,
                              background: "#DBEAFE",
                              color: "#1E40AF",
                            }}
                          >
                            ⭐ À LA UNE
                          </span>
                        )}
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            padding: "2px 7px",
                            borderRadius: 5,
                            background: "#E2E8F0",
                            color: "#062A4E",
                          }}
                        >
                          {String(row.rubric)}
                        </span>
                        {typeObj && (
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              padding: "2px 7px",
                              borderRadius: 5,
                              background: "rgba(2,155,224,0.12)",
                              color: "#077EC0",
                            }}
                          >
                            {typeObj.icon} {typeObj.name}
                          </span>
                        )}
                        {Boolean(row.videoUrl) && (
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              padding: "2px 7px",
                              borderRadius: 5,
                              background: "#FEE2E2",
                              color: "#991B1B",
                            }}
                          >
                            🎬 VIDÉO
                          </span>
                        )}
                        {Boolean(row.audioUrl) && (
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              padding: "2px 7px",
                              borderRadius: 5,
                              background: "#EDE9FE",
                              color: "#5B21B6",
                            }}
                          >
                            🎙️ AUDIO
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: "#062A4E" }}>
                        {String(row.title)}
                      </div>
                      {Boolean(row.subtitle) && (
                        <div
                          style={{
                            fontSize: 12,
                            color: "#475569",
                            marginTop: 2,
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                          }}
                        >
                          {String(row.subtitle)}
                        </div>
                      )}
                      <div style={{ fontSize: 11, color: "#64748B", marginTop: 4 }}>
                        {String(row.location || "Algérie")} • {String(row.publishedAt)} •{" "}
                        {Number(row.views ?? 0)} lectures
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    <Link
                      href={`/article/${encodeURIComponent(String(row.id))}`}
                      target="_blank"
                      className="btn-light"
                      style={{ padding: "7px 12px", fontSize: 12, textDecoration: "none" }}
                    >
                      👁 Voir ↗
                    </Link>
                    <button
                      type="button"
                      className="btn-light"
                      style={{ padding: "7px 12px", fontSize: 12 }}
                      onClick={() => openEditArticlePublisher(row)}
                    >
                      ✍️ Modifier
                    </button>
                    <button
                      type="button"
                      className="btn-navy"
                      style={{ padding: "7px 12px", fontSize: 12, background: "#B91C1C" }}
                      onClick={() => void remove(row)}
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              );
            })}
            {rows.length === 0 && (
              <p style={{ fontSize: 13, color: "#64748B" }}>
                Aucun article publié. Cliquez sur « + Publier un nouvel article » pour commencer.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ONGLET DÉDIÉ : BANQUE D'IMAGES DANS LA BASE CLOUDFLARE D1 */}
      {!loading && tab === "images" && (
        <div style={{ display: "grid", gap: 18 }}>
          <div className="form-card">
            <h3 style={{ fontSize: 18, fontWeight: 800, color: "#062A4E" }}>
              🖼️ Banque d&apos;images dans la base de données Cloudflare D1
            </h3>
            <p style={{ fontSize: 12.5, color: "#475569", marginTop: 4, lineHeight: 1.55 }}>
              Toutes les images importées ici (ou depuis la page de publication d&apos;articles)
              sont enregistrées directement dans la table <code>images</code> (et les blocs binaires
              dans <code>media_files</code> / <code>media_chunks</code>) de votre base Cloudflare
              D1. Toutes les versions et dimensions d&apos;images sont prises en charge (JPG, PNG,
              WEBP, AVIF, GIF, SVG, BMP…).
            </p>

            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*,.jpg,.jpeg,.jfif,.png,.webp,.avif,.gif,.svg,.bmp,.ico,.tif,.tiff,.heic,.heif"
              style={{ display: "none" }}
              onChange={(e) => void handleGalleryImageUpload(e.target.files?.[0])}
            />

            <div className="form-2col" style={{ marginTop: 14 }}>
              <Field label="Titre de l'image (optionnel)">
                <input
                  className="field"
                  value={String(form.title ?? "")}
                  onChange={(e) => set("title", e.target.value)}
                  placeholder="Ex : Photo reportage Tamanrasset"
                />
              </Field>
              <Field label="Légende / Crédit photo (optionnel)">
                <input
                  className="field"
                  value={String(form.caption ?? "")}
                  onChange={(e) => set("caption", e.target.value)}
                  placeholder="Ex : Rédaction ZEINI CANAL INFO"
                />
              </Field>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 10,
                marginTop: 6,
              }}
            >
              <button
                type="button"
                className="live-cta"
                disabled={uploadPct !== null}
                onClick={() => galleryInputRef.current?.click()}
              >
                {uploadPct !== null
                  ? `Enregistrement dans D1 (${uploadPct}%)…`
                  : "📁 Importer une image dans la base de données D1 (toutes dimensions)"}
              </button>
            </div>

            <div
              style={{
                marginTop: 16,
                paddingTop: 14,
                borderTop: "1px solid #E2E8F0",
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                alignItems: "center",
              }}
            >
              <input
                className="field"
                style={{ flex: 1, minWidth: 240, marginBottom: 0 }}
                value={String(form.url ?? "")}
                onChange={(e) => set("url", e.target.value)}
                placeholder="Ou enregistrer un lien d'image externe (https://…)"
              />
              <button
                type="button"
                className="btn-navy"
                onClick={() => void handleSaveExternalImage()}
              >
                + Enregistrer ce lien dans D1
              </button>
            </div>
          </div>

          <div className="form-card">
            <h3 style={{ fontSize: 16, fontWeight: 800, color: "#062A4E", marginBottom: 12 }}>
              Images enregistrées dans la table <code>images</code> ({rows.length})
            </h3>

            {rows.length === 0 ? (
              <p style={{ fontSize: 13, color: "#64748B" }}>
                Aucune image enregistrée pour le moment. Importez votre première photo ci-dessus !
              </p>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
                  gap: 14,
                }}
              >
                {rows.map((row) => {
                  const dims =
                    row.width && row.height ? `${Number(row.width)}×${Number(row.height)} px` : null;
                  const kb = Number(row.byteSize ?? 0) > 0 ? `${Math.max(1, Math.round(Number(row.byteSize) / 1024))} Ko` : null;
                  return (
                    <div
                      key={String(row.id)}
                      style={{
                        border: "1px solid #E2E8F0",
                        borderRadius: 14,
                        overflow: "hidden",
                        background: "#F8FAFC",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                      }}
                    >
                      <div>
                        <div
                          style={{
                            aspectRatio: "16 / 10",
                            background: "#0F172A",
                            overflow: "hidden",
                          }}
                        >
                          <img
                            src={String(row.url ?? "")}
                            alt={String(row.title ?? "")}
                            style={{ width: "100%", height: "100%", objectFit: "contain" }}
                          />
                        </div>
                        <div style={{ padding: 12 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 800, color: "#062A4E" }}>
                            {String(row.title || row.fileName || row.id)}
                          </div>
                          {Boolean(row.caption) && (
                            <div style={{ fontSize: 11.5, color: "#475569", marginTop: 2 }}>
                              {String(row.caption)}
                            </div>
                          )}
                          <div style={{ fontSize: 11, color: "#64748B", marginTop: 5 }}>
                            {[String(row.mimeType ?? ""), dims, kb].filter(Boolean).join(" • ")}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          padding: "10px 12px",
                          borderTop: "1px solid #E2E8F0",
                          background: "#FFFFFF",
                          display: "flex",
                          flexWrap: "wrap",
                          gap: 6,
                        }}
                      >
                        <button
                          type="button"
                          className="btn-navy"
                          style={{ padding: "6px 10px", fontSize: 11, flex: 1 }}
                          onClick={() => selectImageForArticle(row)}
                        >
                          ✍️ Utiliser dans un article
                        </button>
                        <button
                          type="button"
                          className="btn-light"
                          style={{ padding: "6px 10px", fontSize: 11 }}
                          onClick={() => {
                            const fullUrl =
                              typeof window !== "undefined" && String(row.url).startsWith("/")
                                ? `${window.location.origin}${String(row.url)}`
                                : String(row.url);
                            if (typeof navigator !== "undefined" && navigator.clipboard) {
                              void navigator.clipboard.writeText(fullUrl);
                              setNotice("Lien de l'image copié dans le presse-papiers.");
                            }
                          }}
                        >
                          📋 Lien
                        </button>
                        <button
                          type="button"
                          className="btn-navy"
                          style={{ padding: "6px 10px", fontSize: 11, background: "#B91C1C" }}
                          onClick={() => void handleDeleteImage(row)}
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ESPACE DÉDIÉ : PUBLIER VIDÉOS / LIENS RÉSEAUX SOCIAUX & AUDIOS */}
      {!loading &&
        (tab === "broadcasts" ||
          tab === "audios" ||
          tab === "types" ||
          tab === "ticker" ||
          tab === "schedule") && (
          <div style={{ display: "grid", gap: 18 }}>
            <div className="form-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <h3 style={{ fontSize: 17, fontWeight: 800, color: "#062A4E" }}>
                    {editing ? "Modifier" : "Nouvelle publication"} —{" "}
                    {TABS.find((t) => t.key === tab)?.label}
                  </h3>
                  {tab === "broadcasts" && (
                    <p style={{ fontSize: 12.5, color: "#64748B", marginTop: 2 }}>
                      Collez un lien vidéo depuis{" "}
                      <strong>YouTube, Facebook, TikTok, Instagram, X/Twitter, Vimeo, Dailymotion</strong>{" "}
                      (affichée exactement comme sur le réseau social dans le lecteur principal du
                      site) ou importez n&apos;importe quel fichier vidéo (MP4, WebM, MOV…).
                    </p>
                  )}
                  {tab === "audios" && (
                    <p style={{ fontSize: 12.5, color: "#64748B", marginTop: 2 }}>
                      Importez un fichier audio{" "}
                      <strong>MP3, MP4/M4A, WAV/WAVE, OGG, OPUS, AAC, FLAC, WEBM</strong> (toutes
                      versions) ou collez un lien audio / podcast.
                    </p>
                  )}
                </div>
                <button type="button" className="btn-light" onClick={startCreate}>
                  + Nouveau
                </button>
              </div>

              <div style={{ display: "grid", gap: 12, marginTop: 14 }}>
                {tab === "broadcasts" && (
                  <>
                    <input
                      ref={videoFileRef}
                      type="file"
                      accept="video/*,.mp4,.m4v,.webm,.mov,.ogv,.ogg,.mkv,.3gp,.avi,.mpeg,.mpg"
                      style={{ display: "none" }}
                      onChange={(e) => void handleBroadcastVideoUpload(e.target.files?.[0])}
                    />
                    <input
                      ref={videoThumbRef}
                      type="file"
                      accept="image/*,.jpg,.jpeg,.png,.webp,.avif,.gif,.svg,.bmp"
                      style={{ display: "none" }}
                      onChange={(e) => void handleBroadcastThumbUpload(e.target.files?.[0])}
                    />

                    <Field label="Titre de la vidéo / de l'émission *">
                      <input
                        className="field"
                        value={String(form.title ?? "")}
                        onChange={(e) => set("title", e.target.value)}
                        placeholder="Ex : Édition spéciale en direct — Reportage terrain"
                      />
                    </Field>

                    <div
                      style={{
                        padding: 14,
                        borderRadius: 12,
                        background: "#F0F9FF",
                        border: "1px solid #BAE6FD",
                        display: "grid",
                        gap: 10,
                      }}
                    >
                      <Field label="Lien vidéo Réseau Social (YouTube, Facebook, TikTok, Instagram, X…) ou fichier importé *">
                        <input
                          className="field"
                          style={{ background: "#FFFFFF", marginBottom: 0 }}
                          value={String(form.videoUrl ?? "")}
                          onChange={(e) => void handlePasteBroadcastVideoUrl(e.target.value)}
                          placeholder="Collez ici le lien YouTube / Facebook / TikTok / Instagram / X ou importez une vidéo…"
                        />
                      </Field>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                        <button
                          type="button"
                          className="btn-navy"
                          style={{ padding: "8px 14px", fontSize: 12 }}
                          disabled={uploadPct !== null}
                          onClick={() => videoFileRef.current?.click()}
                        >
                          {uploadPct !== null
                            ? `Téléversement vidéo (${uploadPct}%)…`
                            : "📹 Importer un fichier vidéo (MP4, WebM, MOV, toutes versions)"}
                        </button>
                      </div>

                      {Boolean(form.videoUrl) && (
                        <div style={{ marginTop: 6 }}>
                          <VideoEmbedPlayer
                            url={String(form.videoUrl)}
                            title={String(form.title ?? "Aperçu vidéo")}
                            poster={String(form.thumbnail ?? "")}
                          />
                        </div>
                      )}
                    </div>

                    <div className="form-2col">
                      <Field label="Nom de l'émission / Programme">
                        <input
                          className="field"
                          value={String(form.showName ?? "")}
                          onChange={(e) => set("showName", e.target.value)}
                          placeholder="LE GRAND JOURNAL / REPORTAGE"
                        />
                      </Field>
                      <Field label="Durée (ex: EN DIRECT ou 24:15)">
                        <input
                          className="field"
                          value={String(form.duration ?? "")}
                          onChange={(e) => set("duration", e.target.value)}
                          placeholder="EN DIRECT ou 12:30"
                        />
                      </Field>
                    </div>

                    <div className="form-2col">
                      <Field label="Présentateur / Source">
                        <input
                          className="field"
                          value={String(form.presenter ?? "")}
                          onChange={(e) => set("presenter", e.target.value)}
                          placeholder="Rédaction ZEINI CANAL INFO"
                        />
                      </Field>
                      <Field label="Rubrique">
                        <select
                          className="field"
                          value={String(form.rubric ?? "Sahara & Sahel")}
                          onChange={(e) => set("rubric", e.target.value)}
                        >
                          {RUBRICS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>

                    <Field label="Image miniature / couverture (toutes dimensions — automatique pour YouTube)">
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        <input
                          className="field"
                          style={{ flex: 1, minWidth: 220, marginBottom: 0 }}
                          value={String(form.thumbnail ?? "")}
                          onChange={(e) => set("thumbnail", e.target.value)}
                          placeholder="https://… ou cliquez sur Importer une image"
                        />
                        <button
                          type="button"
                          className="btn-light"
                          style={{ padding: "8px 14px", fontSize: 12 }}
                          disabled={thumbPct !== null}
                          onClick={() => videoThumbRef.current?.click()}
                        >
                          {thumbPct !== null ? `Image (${thumbPct}%)…` : "🖼️ Importer une image"}
                        </button>
                      </div>
                    </Field>

                    <Field label="Résumé / Présentation de la vidéo">
                      <textarea
                        className="field"
                        rows={3}
                        value={String(form.summary ?? "")}
                        onChange={(e) => set("summary", e.target.value)}
                      />
                    </Field>

                    <Field label="Points clés affichés sous le lecteur (un par ligne)">
                      <textarea
                        className="field"
                        rows={3}
                        value={
                          Array.isArray(form.keyPoints)
                            ? (form.keyPoints as string[]).join("\n")
                            : String(form.keyPoints ?? "")
                        }
                        onChange={(e) => set("keyPoints", e.target.value)}
                      />
                    </Field>

                    <label
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "center",
                        fontSize: 13,
                        fontWeight: 800,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(form.isLive)}
                        onChange={(e) => set("isLive", e.target.checked)}
                      />
                      🔴 Afficher comme Diffusion EN DIRECT (en tête du lecteur principal)
                    </label>
                  </>
                )}

                {tab === "audios" && (
                  <>
                    <input
                      ref={audioFileRef}
                      type="file"
                      accept="audio/*,video/mp4,.mp3,.mp4,.m4a,.m4b,.wav,.wave,.ogg,.oga,.opus,.aac,.flac,.webm,.amr,.3gp,.aif,.aiff,.wma"
                      style={{ display: "none" }}
                      onChange={(e) => void handleStandaloneAudioUpload(e.target.files?.[0])}
                    />
                    <input
                      ref={audioCoverRef}
                      type="file"
                      accept="image/*,.jpg,.jpeg,.png,.webp,.avif,.gif,.svg,.bmp"
                      style={{ display: "none" }}
                      onChange={(e) => void handleAudioCoverUpload(e.target.files?.[0])}
                    />

                    <Field label="Titre du bulletin audio / podcast / émission radio *">
                      <input
                        className="field"
                        value={String(form.title ?? "")}
                        onChange={(e) => set("title", e.target.value)}
                        placeholder="Ex : Journal parlé du soir — Édition bilingue"
                      />
                    </Field>

                    <div
                      style={{
                        padding: 14,
                        borderRadius: 12,
                        background: "#F5F3FF",
                        border: "1px solid #DDD6FE",
                        display: "grid",
                        gap: 10,
                      }}
                    >
                      <Field label="Fichier ou lien Audio (MP3, MP4/M4A, WAV/WAVE, OGG, AAC, FLAC…) *">
                        <input
                          className="field"
                          style={{ background: "#FFFFFF", marginBottom: 0 }}
                          value={String(form.audioUrl ?? "")}
                          onChange={(e) => set("audioUrl", e.target.value)}
                          placeholder="Importez un fichier audio ci-dessous ou collez un lien…"
                        />
                      </Field>
                      <div>
                        <button
                          type="button"
                          className="btn-navy"
                          style={{ padding: "8px 14px", fontSize: 12 }}
                          disabled={uploadPct !== null}
                          onClick={() => audioFileRef.current?.click()}
                        >
                          {uploadPct !== null
                            ? `Téléversement audio (${uploadPct}%)…`
                            : "🎵 Importer un fichier Audio (MP3, MP4, WAV, WAVE, OGG, AAC, FLAC…)"}
                        </button>
                      </div>

                      {Boolean(form.audioUrl) && (
                        <AudioEmbedPlayer
                          url={String(form.audioUrl)}
                          title={String(form.title ?? "Aperçu audio")}
                          subtitle={String(form.speaker ?? "")}
                        />
                      )}
                    </div>

                    <div className="form-2col">
                      <Field label="Intervenant / Journaliste">
                        <input
                          className="field"
                          value={String(form.speaker ?? "")}
                          onChange={(e) => set("speaker", e.target.value)}
                          placeholder="Rédaction ZEINI CANAL INFO"
                        />
                      </Field>
                      <Field label="Rubrique">
                        <select
                          className="field"
                          value={String(form.rubric ?? "Sahara & Sahel")}
                          onChange={(e) => set("rubric", e.target.value)}
                        >
                          {RUBRICS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>

                    <div className="form-2col">
                      <Field label="Durée (automatique à l'import)">
                        <input
                          className="field"
                          value={String(form.duration ?? "")}
                          onChange={(e) => set("duration", e.target.value)}
                          placeholder="08:45"
                        />
                      </Field>
                      <Field label="Image / Pochette (optionnel — toutes dimensions)">
                        <div style={{ display: "flex", gap: 6 }}>
                          <input
                            className="field"
                            style={{ flex: 1, marginBottom: 0 }}
                            value={String(form.coverImage ?? "")}
                            onChange={(e) => set("coverImage", e.target.value)}
                            placeholder="https://… ou importer"
                          />
                          <button
                            type="button"
                            className="btn-light"
                            style={{ padding: "8px 11px", fontSize: 12 }}
                            disabled={thumbPct !== null}
                            onClick={() => audioCoverRef.current?.click()}
                          >
                            {thumbPct !== null ? `${thumbPct}%` : "🖼️"}
                          </button>
                        </div>
                      </Field>
                    </div>

                    <Field label="Description / Résumé de l'audio">
                      <textarea
                        className="field"
                        rows={2}
                        value={String(form.description ?? "")}
                        onChange={(e) => set("description", e.target.value)}
                      />
                    </Field>

                    <label
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "center",
                        fontSize: 13,
                        fontWeight: 800,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(form.isRadioLive)}
                        onChange={(e) => set("isRadioLive", e.target.checked)}
                      />
                      📻 Définir comme Flux Radio Principal (joué par le bouton « Radio » en haut du
                      site)
                    </label>
                  </>
                )}

                {tab === "types" && (
                  <>
                    <Field label="Nom du type *">
                      <input
                        className="field"
                        value={String(form.name ?? "")}
                        onChange={(e) => set("name", e.target.value)}
                        placeholder="Ex : Reportage"
                      />
                    </Field>
                    <Field label="Slug (identifiant technique)">
                      <input
                        className="field"
                        value={String(form.slug ?? "")}
                        onChange={(e) => set("slug", e.target.value)}
                        placeholder="reportage"
                      />
                    </Field>
                    <Field label="Description">
                      <textarea
                        className="field"
                        rows={2}
                        value={String(form.description ?? "")}
                        onChange={(e) => set("description", e.target.value)}
                      />
                    </Field>
                    <div className="form-2col">
                      <Field label="Icône (emoji)">
                        <input
                          className="field"
                          value={String(form.icon ?? "")}
                          onChange={(e) => set("icon", e.target.value)}
                          placeholder="📰"
                        />
                      </Field>
                      <Field label="Couleur">
                        <input
                          className="field"
                          type="color"
                          value={String(form.color ?? "#077EC0")}
                          onChange={(e) => set("color", e.target.value)}
                        />
                      </Field>
                    </div>
                    <Field label="Ordre d'affichage">
                      <input
                        className="field"
                        type="number"
                        value={Number(form.sortOrder ?? 0)}
                        onChange={(e) => set("sortOrder", Number(e.target.value))}
                      />
                    </Field>
                  </>
                )}

                {tab === "ticker" && (
                  <>
                    <Field label="Badge (heure • rubrique)">
                      <input
                        className="field"
                        value={String(form.badge ?? "")}
                        onChange={(e) => set("badge", e.target.value)}
                        placeholder="19:45 • ÉDUCATION"
                      />
                    </Field>
                    <Field label="Texte du fil continu *">
                      <textarea
                        className="field"
                        rows={3}
                        value={String(form.text ?? "")}
                        onChange={(e) => set("text", e.target.value)}
                      />
                    </Field>
                    <label
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "center",
                        fontSize: 13,
                        fontWeight: 700,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(form.urgent)}
                        onChange={(e) => set("urgent", e.target.checked)}
                      />
                      Urgent (badge rouge)
                    </label>
                  </>
                )}

                {tab === "schedule" && (
                  <>
                    <Field label="Horaire">
                      <input
                        className="field"
                        value={String(form.timeLabel ?? "")}
                        onChange={(e) => set("timeLabel", e.target.value)}
                        placeholder="🕒 20:00"
                      />
                    </Field>
                    <Field label="Titre du programme *">
                      <input
                        className="field"
                        value={String(form.title ?? "")}
                        onChange={(e) => set("title", e.target.value)}
                      />
                    </Field>
                    <Field label="Description">
                      <input
                        className="field"
                        value={String(form.description ?? "")}
                        onChange={(e) => set("description", e.target.value)}
                      />
                    </Field>
                  </>
                )}

                <div>
                  <button
                    type="button"
                    className="live-cta"
                    disabled={uploadPct !== null || thumbPct !== null}
                    onClick={() => void save()}
                  >
                    {editing ? "💾 Enregistrer les modifications" : "🚀 Publier sur le site"}
                  </button>
                </div>
              </div>
            </div>

            <div className="form-card">
              <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>
                {TABS.find((t) => t.key === tab)?.label} ({rows.length})
              </h3>
              <div style={{ display: "grid", gap: 8 }}>
                {rows.map((row) => (
                  <div
                    key={String(row.id)}
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      border: "1px solid #E2E8F0",
                      borderRadius: 12,
                      padding: "10px 12px",
                      background: "#F8FAFC",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 800, color: "#062A4E" }}>
                        {tab === "types"
                          ? `${String(row.icon)} ${String(row.name)}`
                          : tab === "ticker"
                            ? String(row.text)
                            : String(row.title ?? row.id)}
                      </div>
                      <div style={{ fontSize: 11, color: "#64748B" }}>
                        {tab === "types"
                          ? `${String(row.slug)} • ${String(row.description ?? "")}`
                          : tab === "broadcasts"
                            ? `${String(row.showName)} • ${String(row.duration)}${row.videoUrl ? " • 🎬 Vidéo active" : ""}`
                            : tab === "audios"
                              ? `${String(row.speaker)} • ${String(row.duration || "Audio")}${row.isRadioLive ? " • 📻 Radio principale" : ""}`
                              : tab === "ticker"
                                ? `${String(row.badge)}${row.urgent ? " • URGENT" : ""}`
                                : `${String(row.timeLabel)} • ${String(row.description ?? "")}`}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="btn-light"
                        style={{ padding: "7px 12px", fontSize: 12 }}
                        onClick={() => startEdit(row)}
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        className="btn-navy"
                        style={{ padding: "7px 12px", fontSize: 12 }}
                        onClick={() => void remove(row)}
                      >
                        Supprimer
                      </button>
                    </div>
                  </div>
                ))}
                {rows.length === 0 && (
                  <p style={{ fontSize: 13, color: "#64748B" }}>Aucun élément publié.</p>
                )}
              </div>
            </div>
          </div>
        )}

      {/* ONGLET ADMINISTRATEURS (PROPRIÉTAIRE UNIQUEMENT) */}
      {!loading && tab === "admins" && isOwner && (
        <div style={{ display: "grid", gap: 18 }}>
          <div className="form-card" style={{ borderLeft: "4px solid #029BE0" }}>
            <h3 style={{ fontSize: 16, fontWeight: 800 }}>
              🔑 Mon code d&apos;accès Propriétaire ({admin.email})
            </h3>
            <p style={{ fontSize: 12.5, color: "#475569", marginTop: 6, lineHeight: 1.55 }}>
              Vous pouvez modifier votre mot de passe propriétaire directement ci-dessous (chiffré
              dans la table <code>admins</code> de Cloudflare D1), ou définir la variable secrète{" "}
              <code>ADMIN_PASSWORD</code> dans <strong>Vercel → Settings → Environment Variables</strong>{" "}
              qui prendra automatiquement la priorité.
            </p>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                alignItems: "center",
                marginTop: 12,
              }}
            >
              <input
                className="field"
                type="password"
                style={{ flex: 1, minWidth: 220, marginBottom: 0 }}
                value={ownerNewPassword}
                onChange={(e) => setOwnerNewPassword(e.target.value)}
                placeholder="Nouveau mot de passe propriétaire (8 caractères min.)"
              />
              <button
                type="button"
                className="live-cta"
                onClick={() => void changeOwnerPassword()}
              >
                Enregistrer mon nouveau code
              </button>
            </div>
          </div>

          <div className="form-card">
            <h3 style={{ fontSize: 16, fontWeight: 800 }}>👑 Ajouter un administrateur</h3>
            <p style={{ fontSize: 13, color: "#475569", marginTop: 6 }}>
              Seul le propriétaire peut créer des comptes administrateurs. La personne pourra
              ensuite se connecter avec son e-mail et son mot de passe.
            </p>
            <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
              <Field label="Adresse e-mail *">
                <input
                  className="field"
                  type="email"
                  value={String(form.email ?? "")}
                  onChange={(e) => set("email", e.target.value)}
                  placeholder="prenom.nom@exemple.com"
                />
              </Field>
              <Field label="Mot de passe * (8 caractères minimum)">
                <input
                  className="field"
                  type="text"
                  value={String(form.password ?? "")}
                  onChange={(e) => set("password", e.target.value)}
                  placeholder="Mot de passe de l'administrateur"
                />
              </Field>
              <Field label="Rôle">
                <select
                  className="field"
                  value={String(form.role ?? "admin")}
                  onChange={(e) => set("role", e.target.value)}
                >
                  <option value="admin">Administrateur</option>
                  <option value="owner">Propriétaire</option>
                </select>
              </Field>
              <div>
                <button type="button" className="btn-navy" onClick={() => void createAdmin()}>
                  Créer le compte administrateur
                </button>
              </div>
            </div>
          </div>

          <div className="form-card">
            <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>
              Comptes administrateurs ({rows.length})
            </h3>
            <div style={{ display: "grid", gap: 8 }}>
              {rows.map((row) => (
                <div
                  key={String(row.id)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 8,
                    alignItems: "center",
                    border: "1px solid #E2E8F0",
                    borderRadius: 12,
                    padding: "10px 12px",
                    background: "#F8FAFC",
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 700 }}>
                    {String(row.email)}{" "}
                    <span style={{ color: "#077EC0", fontWeight: 800 }}>
                      {String(row.role) === "owner" ? "👑 Propriétaire" : "Administrateur"}
                    </span>
                    {(Number(row.id) === admin.id ||
                      String(row.email).toLowerCase() === admin.email.toLowerCase()) && (
                      <span style={{ color: "#64748B" }}> (vous)</span>
                    )}
                  </span>
                  {Number(row.id) !== admin.id &&
                    String(row.email).toLowerCase() !== admin.email.toLowerCase() && (
                      <button
                        type="button"
                        className="btn-navy"
                        style={{ padding: "6px 10px", fontSize: 12 }}
                        onClick={() => void removeAdmin(row)}
                      >
                        Supprimer
                      </button>
                    )}
                </div>
              ))}
              {rows.length === 0 && (
                <p style={{ fontSize: 13, color: "#64748B" }}>Aucun compte.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ONGLET TÉMOIGNAGES */}
      {!loading && tab === "tips" && (
        <div className="form-card">
          <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>
            Témoignages citoyens ({rows.length})
          </h3>
          <div style={{ display: "grid", gap: 8 }}>
            {rows.map((row) => (
              <div
                key={String(row.id)}
                style={{
                  border: "1px solid #E2E8F0",
                  borderRadius: 12,
                  padding: 12,
                  background: "#F8FAFC",
                }}
              >
                <div
                  style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}
                >
                  <strong style={{ fontSize: 13 }}>
                    {String(row.name || "Anonyme")} — {String(row.location || "—")}
                  </strong>
                  <span style={{ fontSize: 11, fontWeight: 800, color: "#077EC0" }}>
                    {String(row.status)}
                  </span>
                </div>
                <p style={{ fontSize: 13, color: "#334155", marginTop: 6 }}>
                  {String(row.message)}
                </p>
                <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn-light"
                    style={{ padding: "6px 10px", fontSize: 12 }}
                    onClick={() => void patchTip(row, "traité")}
                  >
                    Marquer traité
                  </button>
                  <button
                    type="button"
                    className="btn-light"
                    style={{ padding: "6px 10px", fontSize: 12 }}
                    onClick={() => void patchTip(row, "en cours")}
                  >
                    En cours
                  </button>
                  <button
                    type="button"
                    className="btn-navy"
                    style={{ padding: "6px 10px", fontSize: 12 }}
                    onClick={() => void removeTipOrSubscriber(row)}
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            ))}
            {rows.length === 0 && (
              <p style={{ fontSize: 13, color: "#64748B" }}>Aucun témoignage reçu.</p>
            )}
          </div>
        </div>
      )}

      {/* ONGLET ABONNÉS */}
      {!loading && tab === "subscribers" && (
        <div className="form-card">
          <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>
            Abonnés à la lettre quotidienne ({rows.length})
          </h3>
          <div style={{ display: "grid", gap: 8 }}>
            {rows.map((row) => (
              <div
                key={String(row.id)}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                  alignItems: "center",
                  border: "1px solid #E2E8F0",
                  borderRadius: 12,
                  padding: "10px 12px",
                  background: "#F8FAFC",
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 700 }}>
                  {String(row.email)}{" "}
                  <span style={{ color: "#64748B", fontWeight: 600 }}>({String(row.locale)})</span>
                </span>
                <button
                  type="button"
                  className="btn-navy"
                  style={{ padding: "6px 10px", fontSize: 12 }}
                  onClick={() => void removeTipOrSubscriber(row)}
                >
                  Retirer
                </button>
              </div>
            ))}
            {rows.length === 0 && (
              <p style={{ fontSize: 13, color: "#64748B" }}>Aucun abonné pour le moment.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
