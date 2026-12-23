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
import type { ArticleTypeRow, RadioConfig, SocialLinks } from "@/lib/site-types";

type Tab =
  | "publier"
  | "gestion-articles"
  | "archives-publiques"
  | "articles-valider"
  | "genres"
  | "equipe"
  | "reseaux-sociaux"
  | "notifications"
  | "commentaires"
  | "statistiques"
  | "propositions"
  | "correspondance"
  | "video-podcast"
  | "emissions-radio"
  | "acces-radio"
  | "images";

type AnyRow = Record<string, unknown> & { id: string | number };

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

export default function AdminPanel({
  admin,
}: {
  admin: { id: number; email: string; role: string };
}) {
  const isOwner = admin.role === "owner";

  // Onglet actif par défaut : PUBLIER UN ARTICLE (exactement comme sur la capture)
  const [tab, setTab] = useState<Tab>("publier");
  const [stats, setStats] = useState<Record<string, number>>({});
  const [topArticles, setTopArticles] = useState<AnyRow[]>([]);
  const [dbConnected, setDbConnected] = useState<boolean | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [demoResetDone, setDemoResetDone] = useState(false);

  const [articlesList, setArticlesList] = useState<AnyRow[]>([]);
  const [types, setTypes] = useState<ArticleTypeRow[]>([]);
  const [broadcastsList, setBroadcastsList] = useState<AnyRow[]>([]);
  const [audiosList, setAudiosList] = useState<AnyRow[]>([]);
  const [rows, setRows] = useState<AnyRow[]>([]);
  const [subscribersList, setSubscribersList] = useState<AnyRow[]>([]);

  const [socialLinks, setSocialLinks] = useState<SocialLinks>({});
  const [radioConfig, setRadioConfig] = useState<RadioConfig>({});
  const [radioLiveState, setRadioLiveState] = useState<{ isOnAir: boolean; listeners: number }>({
    isOnAir: true,
    listeners: 4820,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<AnyRow | null>(null);
  const [editingArticle, setEditingArticle] = useState<EditableArticle | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [articleSearch, setArticleSearch] = useState("");
  const [mediaSubMode, setMediaSubMode] = useState<"video" | "podcast">("video");

  // Assistant guidé de création / changement de mot de passe
  const [passwordWizardOpen, setPasswordWizardOpen] = useState(false);
  const [newPass1, setNewPass1] = useState("");
  const [newPass2, setNewPass2] = useState("");
  const [showNewPass, setShowNewPass] = useState(false);
  const [savingPass, setSavingPass] = useState(false);

  // Téléversements fichiers
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [thumbPct, setThumbPct] = useState<number | null>(null);
  const videoFileRef = useRef<HTMLInputElement | null>(null);
  const videoThumbRef = useRef<HTMLInputElement | null>(null);
  const audioFileRef = useRef<HTMLInputElement | null>(null);
  const audioCoverRef = useRef<HTMLInputElement | null>(null);
  const radioAudioFileRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // Réinitialisation des données de test
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [clearSubsOnReset, setClearSubsOnReset] = useState(false);
  const [resetPending, setResetPending] = useState(false);

  const refreshStats = useCallback(async () => {
    try {
      const payload = await api("/api/admin/stats");
      setStats((payload.stats as Record<string, number>) ?? {});
      setTopArticles((payload.topArticles as AnyRow[]) ?? []);
      setDbConnected(payload.dbConnected !== false);
      setDbError(payload.dbError ? String(payload.dbError) : null);
      setDemoResetDone(Boolean(payload.demoReset));
    } catch {
      /* ignore */
    }
  }, []);

  const loadTab = useCallback(
    async (nextTab: Tab) => {
      setLoading(true);
      setError(null);
      try {
        await refreshStats();

        if (nextTab === "publier") {
          const typePayload = await api("/api/admin/types");
          setTypes((typePayload.types as ArticleTypeRow[]) ?? []);
        } else if (
          nextTab === "gestion-articles" ||
          nextTab === "archives-publiques" ||
          nextTab === "articles-valider"
        ) {
          const [artPayload, typePayload] = await Promise.all([
            api("/api/admin/articles"),
            api("/api/admin/types"),
          ]);
          setArticlesList((artPayload.articles as AnyRow[]) ?? []);
          setTypes((typePayload.types as ArticleTypeRow[]) ?? []);
        } else if (nextTab === "genres") {
          const payload = await api("/api/admin/types");
          setRows((payload.types as AnyRow[]) ?? []);
        } else if (nextTab === "equipe") {
          if (isOwner) {
            const payload = await api("/api/admin/admins");
            setRows((payload.admins as AnyRow[]) ?? []);
          } else {
            setRows([]);
          }
        } else if (nextTab === "reseaux-sociaux" || nextTab === "acces-radio") {
          const [settingsPayload, audPayload] = await Promise.all([
            api("/api/admin/settings"),
            api("/api/admin/audios"),
          ]);
          setSocialLinks((settingsPayload.socialLinks as SocialLinks) ?? {});
          setRadioConfig((settingsPayload.radioConfig as RadioConfig) ?? {});
          setRadioLiveState(
            (settingsPayload.radioState as { isOnAir: boolean; listeners: number }) ?? {
              isOnAir: true,
              listeners: 4820,
            },
          );
          setAudiosList((audPayload.audios as AnyRow[]) ?? []);
        } else if (nextTab === "notifications") {
          const [notifPayload, subPayload] = await Promise.all([
            api("/api/admin/notifications"),
            api("/api/admin/subscribers"),
          ]);
          setRows((notifPayload.notifications as AnyRow[]) ?? []);
          setSubscribersList((subPayload.subscribers as AnyRow[]) ?? []);
        } else if (nextTab === "commentaires") {
          const payload = await api("/api/admin/comments");
          setRows((payload.comments as AnyRow[]) ?? []);
        } else if (nextTab === "propositions") {
          const payload = await api("/api/admin/tips");
          setRows((payload.tips as AnyRow[]) ?? []);
        } else if (nextTab === "correspondance") {
          const payload = await api("/api/admin/correspondences");
          setRows((payload.correspondences as AnyRow[]) ?? []);
        } else if (nextTab === "video-podcast") {
          const [bPayload, aPayload] = await Promise.all([
            api("/api/admin/broadcasts"),
            api("/api/admin/audios"),
          ]);
          setBroadcastsList((bPayload.broadcasts as AnyRow[]) ?? []);
          setAudiosList((aPayload.audios as AnyRow[]) ?? []);
        } else if (nextTab === "emissions-radio") {
          const [sPayload, aPayload] = await Promise.all([
            api("/api/admin/schedule"),
            api("/api/admin/audios"),
          ]);
          setRows((sPayload.schedule as AnyRow[]) ?? []);
          setAudiosList((aPayload.audios as AnyRow[]) ?? []);
        } else if (nextTab === "images") {
          const payload = await api("/api/admin/images");
          setRows((payload.images as AnyRow[]) ?? []);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Chargement impossible.");
      } finally {
        setLoading(false);
      }
    },
    [isOwner, refreshStats],
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([api("/api/admin/stats"), api("/api/admin/types")])
      .then(([statsPayload, typesPayload]) => {
        if (cancelled) return;
        setStats((statsPayload.stats as Record<string, number>) ?? {});
        setTopArticles((statsPayload.topArticles as AnyRow[]) ?? []);
        setDbConnected(statsPayload.dbConnected !== false);
        setDbError(statsPayload.dbError ? String(statsPayload.dbError) : null);
        setDemoResetDone(Boolean(statsPayload.demoReset));
        setTypes((typesPayload.types as ArticleTypeRow[]) ?? []);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  function switchTab(nextTab: Tab) {
    setTab(nextTab);
    setEditing(null);
    setForm({});
    void loadTab(nextTab);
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

  // --- Assistant guidé de création/modification du mot de passe propriétaire ---
  async function handleSaveOwnerPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (newPass1.length < 8) {
      setError("Votre nouveau mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (newPass1 !== newPass2) {
      setError("Les deux mots de passe ne correspondent pas. Vérifiez votre saisie.");
      return;
    }
    setSavingPass(true);
    try {
      const payload = await api("/api/admin/admins", {
        method: "PATCH",
        body: JSON.stringify({ email: admin.email, newPassword: newPass1 }),
      });
      setNewPass1("");
      setNewPass2("");
      setPasswordWizardOpen(false);
      setNotice(
        String(
          payload.message ??
            "Votre nouveau mot de passe a été enregistré et activé avec succès !",
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'enregistrer le mot de passe.");
    } finally {
      setSavingPass(false);
    }
  }

  // --- Actions Articles (Valider, Archiver, Restaurer, Supprimer) ---
  async function updateArticleStatus(id: string, status: "published" | "pending" | "archived") {
    setError(null);
    try {
      await api(`/api/admin/articles/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      setNotice(
        status === "published"
          ? "Article validé et publié en ligne !"
          : status === "archived"
            ? "Article déplacé dans les Archives publiques."
            : "Article placé dans « Articles à valider ».",
      );
      await loadTab(tab);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action impossible.");
    }
  }

  async function deleteArticle(id: string) {
    if (!window.confirm("Supprimer définitivement cet article ?")) return;
    setError(null);
    try {
      await api(`/api/admin/articles/${encodeURIComponent(id)}`, { method: "DELETE" });
      setNotice("Article supprimé.");
      await loadTab(tab);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  // --- Actions Genres d'actualité ---
  async function saveGenre() {
    setError(null);
    try {
      if (editing) {
        await api(`/api/admin/types/${editing.id}`, { method: "PUT", body: JSON.stringify(form) });
      } else {
        await api("/api/admin/types", { method: "POST", body: JSON.stringify(form) });
      }
      setNotice("Genre d'actualité enregistré.");
      setEditing(null);
      setForm({});
      await loadTab("genres");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    }
  }

  async function deleteGenre(id: number | string) {
    if (!window.confirm("Supprimer ce genre d'actualité ?")) return;
    try {
      await api(`/api/admin/types/${id}`, { method: "DELETE" });
      setNotice("Genre supprimé.");
      await loadTab("genres");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  // --- Actions Équipe & Modération ---
  async function createAdminAccount() {
    setError(null);
    try {
      await api("/api/admin/admins", { method: "POST", body: JSON.stringify(form) });
      setNotice("Nouveau membre ajouté à l'équipe d'administration.");
      setForm({});
      await loadTab("equipe");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Création impossible.");
    }
  }

  async function removeAdminAccount(row: AnyRow) {
    if (!window.confirm(`Retirer l'accès administrateur de ${String(row.email)} ?`)) return;
    try {
      await api(`/api/admin/admins/${row.id}`, { method: "DELETE" });
      setNotice("Accès administrateur retiré.");
      await loadTab("equipe");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  // --- Actions Réseaux Sociaux & Accès Radio ---
  async function saveSocialSettings() {
    setError(null);
    try {
      await api("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ socialLinks }),
      });
      setNotice("Liens officiels des réseaux sociaux enregistrés et affichés sur le site.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    }
  }

  async function saveRadioAccessSettings() {
    setError(null);
    try {
      await api("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ radioConfig, radioState: radioLiveState }),
      });
      setNotice("Paramètres d'Accès Radio et statut du direct mis à jour.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    }
  }

  async function handleRadioStreamFileUpload(file: File | null | undefined) {
    if (!file) return;
    setError(null);
    setUploadPct(1);
    try {
      const res = await uploadMediaFileToSite(file, "audio", (pct) => setUploadPct(pct));
      setRadioConfig((prev) => ({ ...prev, streamUrl: res.url }));
      setNotice("Fichier audio importé comme flux Radio principal. Cliquez sur Enregistrer.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de l'import audio.");
    } finally {
      setUploadPct(null);
    }
  }

  // --- Actions Notifications Push ---
  async function sendPushAlert() {
    setError(null);
    try {
      await api("/api/admin/notifications", {
        method: "POST",
        body: JSON.stringify({
          title: String(form.title ?? ""),
          body: String(form.body ?? ""),
          targetUrl: String(form.targetUrl ?? "/"),
          urgent: Boolean(form.urgent),
          alsoAddToWire: form.alsoAddToWire !== false,
        }),
      });
      setForm({});
      setNotice("Notification Push diffusée et enregistrée !");
      await loadTab("notifications");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Diffusion impossible.");
    }
  }

  async function deleteNotification(id: number | string) {
    await api("/api/admin/notifications", { method: "DELETE", body: JSON.stringify({ id }) });
    await loadTab("notifications");
  }

  // --- Actions Commentaires ---
  async function moderateComment(id: number | string, status: string) {
    await api("/api/admin/comments", { method: "PATCH", body: JSON.stringify({ id, status }) });
    await loadTab("commentaires");
  }

  async function deleteComment(id: number | string) {
    await api("/api/admin/comments", { method: "DELETE", body: JSON.stringify({ id }) });
    await loadTab("commentaires");
  }

  // --- Actions Propositions privées & Correspondance ---
  async function updateProposalStatus(id: number | string, status: string) {
    await api("/api/admin/tips", { method: "PATCH", body: JSON.stringify({ id, status }) });
    await loadTab("propositions");
  }

  async function deleteProposal(id: number | string) {
    await api("/api/admin/tips", { method: "DELETE", body: JSON.stringify({ id }) });
    await loadTab("propositions");
  }

  function convertProposalToDraft(row: AnyRow) {
    setEditingArticle({
      title: `Sujet proposé : ${String(row.location || "Terrain")}`,
      subtitle: String(row.message ?? "").slice(0, 220),
      content: [String(row.message ?? "")],
      location: String(row.location || "Algérie"),
      author: String(row.name ? `Proposition : ${String(row.name)}` : "Rédaction ZEINI CANAL INFO"),
      status: "pending",
    });
    switchTab("publier");
  }

  async function updateCorrespondenceStatus(id: number | string, status: string) {
    await api("/api/admin/correspondences", {
      method: "PATCH",
      body: JSON.stringify({ id, status }),
    });
    await loadTab("correspondance");
  }

  async function deleteCorrespondence(id: number | string) {
    await api("/api/admin/correspondences", {
      method: "DELETE",
      body: JSON.stringify({ id }),
    });
    await loadTab("correspondance");
  }

  // --- Actions Vidéo & Podcast / Émissions Radio ---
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
      setError(err instanceof Error ? err.message : "Échec de l'import miniature.");
    } finally {
      setThumbPct(null);
    }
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

  async function saveBroadcastVideo() {
    setError(null);
    try {
      const payload = {
        ...form,
        keyPoints:
          typeof form.keyPoints === "string"
            ? String(form.keyPoints).split("\n").filter(Boolean)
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
      setNotice("Vidéo publiée avec succès !");
      setEditing(null);
      setForm({});
      await loadTab("video-podcast");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publication vidéo impossible.");
    }
  }

  async function deleteBroadcastVideo(id: string | number) {
    if (!window.confirm("Supprimer cette vidéo ?")) return;
    await api(`/api/admin/broadcasts/${id}`, { method: "DELETE" });
    await loadTab("video-podcast");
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
      setError(err instanceof Error ? err.message : "Échec de l'import pochette.");
    } finally {
      setThumbPct(null);
    }
  }

  async function savePodcastAudio(reloadTarget: Tab = "video-podcast") {
    setError(null);
    try {
      const payload = { ...form, isRadioLive: Boolean(form.isRadioLive) };
      if (editing) {
        await api(`/api/admin/audios/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await api("/api/admin/audios", { method: "POST", body: JSON.stringify(payload) });
      }
      setNotice("Audio / Podcast publié avec succès !");
      setEditing(null);
      setForm({});
      await loadTab(reloadTarget);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publication audio impossible.");
    }
  }

  async function deletePodcastAudio(id: string | number, reloadTarget: Tab = "video-podcast") {
    if (!window.confirm("Supprimer cet enregistrement audio ?")) return;
    await api(`/api/admin/audios/${id}`, { method: "DELETE" });
    await loadTab(reloadTarget);
  }

  async function saveRadioScheduleSlot() {
    setError(null);
    try {
      if (editing) {
        await api(`/api/admin/schedule/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(form),
        });
      } else {
        await api("/api/admin/schedule", { method: "POST", body: JSON.stringify(form) });
      }
      setNotice("Émission ajoutée à la grille.");
      setEditing(null);
      setForm({});
      await loadTab("emissions-radio");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    }
  }

  async function deleteRadioScheduleSlot(id: string | number) {
    if (!window.confirm("Supprimer ce créneau d'émission ?")) return;
    await api(`/api/admin/schedule/${id}`, { method: "DELETE" });
    await loadTab("emissions-radio");
  }

  // --- Banque d'images D1 ---
  async function handleGalleryImageUpload(file: File | null | undefined) {
    if (!file) return;
    setError(null);
    setUploadPct(1);
    try {
      await uploadMediaFileToSite(file, "image", (pct) => setUploadPct(pct), {
        title: String(form.title ?? ""),
        caption: String(form.caption ?? ""),
      });
      setForm({});
      setNotice("Image enregistrée dans la table `images` de Cloudflare D1.");
      await loadTab("images");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de l'enregistrement.");
    } finally {
      setUploadPct(null);
      if (galleryInputRef.current) galleryInputRef.current.value = "";
    }
  }

  async function handleDeleteImage(row: AnyRow) {
    if (!window.confirm("Supprimer cette image de la base D1 ?")) return;
    await api("/api/admin/images", { method: "DELETE", body: JSON.stringify({ id: row.id }) });
    await loadTab("images");
  }

  function selectImageForArticle(row: AnyRow) {
    setEditingArticle({
      image: String(row.url ?? ""),
      imageCaption: String(row.caption ?? ""),
    });
    switchTab("publier");
  }

  // --- Réinitialisation des données de test ---
  async function executeResetDemoData() {
    setResetPending(true);
    setError(null);
    try {
      const payload = await api("/api/admin/reset", {
        method: "POST",
        body: JSON.stringify({ confirm: true, clearSubscribers: clearSubsOnReset }),
      });
      setConfirmResetOpen(false);
      setDemoResetDone(true);
      setNotice(String(payload.message ?? "Réinitialisation effectuée."));
      await loadTab(tab);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Réinitialisation impossible.");
    } finally {
      setResetPending(false);
    }
  }

  async function logout() {
    await api("/api/admin/logout", { method: "POST" });
    window.location.reload();
  }

  // Compteurs dynamiques pour la barre des 15 onglets
  const publishedArticlesCount = stats.articles ?? 0;
  const pendingArticlesCount = stats.articlesPending ?? 0;
  const propositionsPendingCount = stats.propositionsPending ?? 0;
  const correspondencesPendingCount = stats.correspondencesPending ?? 0;
  const videoPodcastCount = stats.videoPodcast ?? 0;

  // Les 15 pages exactes de la capture d'écran (dans l'ordre exact sur 3 lignes de 5)
  const MAIN_TABS: {
    key: Tab;
    label: string;
    redBadge?: number;
  }[] = [
    // Ligne 1
    { key: "publier", label: "PUBLIER UN ARTICLE" },
    { key: "gestion-articles", label: `GESTION DES ARTICLES (${publishedArticlesCount})` },
    { key: "archives-publiques", label: "ARCHIVES PUBLIQUES" },
    { key: "articles-valider", label: "ARTICLES À VALIDER", redBadge: pendingArticlesCount },
    { key: "genres", label: "GENRES D’ACTUALITÉ" },
    // Ligne 2
    { key: "equipe", label: "ÉQUIPE & MODÉRATION" },
    { key: "reseaux-sociaux", label: "RÉSEAUX SOCIAUX" },
    { key: "notifications", label: "NOTIFICATIONS PUSH" },
    { key: "commentaires", label: "COMMENTAIRES" },
    { key: "statistiques", label: "STATISTIQUES" },
    // Ligne 3
    { key: "propositions", label: "PROPOSITIONS PRIVÉES", redBadge: propositionsPendingCount },
    { key: "correspondance", label: "CORRESPONDANCE", redBadge: correspondencesPendingCount },
    { key: "video-podcast", label: `VIDÉO & PODCAST (${videoPodcastCount})` },
    { key: "emissions-radio", label: "ÉMISSIONS RADIO" },
    { key: "acces-radio", label: "ACCÈS RADIO" },
  ];

  const filteredPublishedArticles = articlesList.filter((a) => {
    const st = String(a.status || "published");
    if (tab === "gestion-articles" && st !== "published") return false;
    if (tab === "archives-publiques" && st !== "archived") return false;
    if (tab === "articles-valider" && st !== "pending") return false;
    if (articleSearch.trim()) {
      const q = articleSearch.trim().toLowerCase();
      const hay = `${String(a.title ?? "")} ${String(a.subtitle ?? "")} ${String(a.rubric ?? "")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div style={{ maxWidth: 1280, margin: "0 auto", padding: "20px 14px 60px" }}>
      {/* En-tête supérieur Admin */}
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
              {isOwner ? "👑 Propriétaire" : "Équipe Rédaction"} ({admin.email}) — Région : Algérie
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {isOwner && (
            <button
              type="button"
              className="live-cta"
              onClick={() => setPasswordWizardOpen((prev) => !prev)}
            >
              🔑 Mon mot de passe
            </button>
          )}
          <button
            type="button"
            className={`btn-light${tab === "images" ? " active" : ""}`}
            style={{ padding: "9px 14px", fontSize: 12 }}
            onClick={() => switchTab("images")}
          >
            🖼️ Images D1 ({stats.images ?? 0})
          </button>
          <Link
            className="btn-light"
            href="/"
            style={{ textDecoration: "none", padding: "9px 14px", fontSize: 12 }}
          >
            ← Voir le site
          </Link>
          <button
            type="button"
            className="btn-navy"
            style={{ padding: "9px 14px", fontSize: 12, border: "1px solid rgba(255,255,255,0.2)" }}
            onClick={() => void logout()}
          >
            Déconnexion
          </button>
        </div>
      </header>

      {/* ASSISTANT GUIDÉ EN 3 ÉTAPES POUR CRÉER / CHANGER LE MOT DE PASSE PROPRIÉTAIRE */}
      {isOwner && passwordWizardOpen && (
        <form
          onSubmit={(e) => void handleSaveOwnerPassword(e)}
          className="form-card"
          style={{
            marginTop: 16,
            border: "2px solid #029BE0",
            background: "#F0F9FF",
          }}
        >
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
              <div className="sec-kicker">🔑 ASSISTANT RAPIDE — 3 ÉTAPES SIMPLES</div>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: "#062A4E", marginTop: 2 }}>
                Créer ou remplacer mon mot de passe Propriétaire ({admin.email})
              </h3>
            </div>
            <button
              type="button"
              className="btn-light"
              style={{ padding: "6px 12px", fontSize: 12 }}
              onClick={() => setPasswordWizardOpen(false)}
            >
              Fermer ✕
            </button>
          </div>

          <div className="form-2col" style={{ marginTop: 14 }}>
            <Field label="Étape 1 — Tapez votre nouveau mot de passe (8 caractères minimum) *">
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  className="field"
                  style={{ marginBottom: 0, background: "#FFFFFF", flex: 1 }}
                  type={showNewPass ? "text" : "password"}
                  value={newPass1}
                  onChange={(e) => setNewPass1(e.target.value)}
                  placeholder="Choisissez votre code secret personnel…"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  className="btn-light"
                  style={{ padding: "8px 12px", fontSize: 12 }}
                  onClick={() => setShowNewPass((p) => !p)}
                >
                  {showNewPass ? "🙈 Masquer" : "👁 Voir"}
                </button>
              </div>
            </Field>

            <Field label="Étape 2 — Retapez le même mot de passe pour confirmer *">
              <input
                className="field"
                style={{ marginBottom: 0, background: "#FFFFFF" }}
                type={showNewPass ? "text" : "password"}
                value={newPass2}
                onChange={(e) => setNewPass2(e.target.value)}
                placeholder="Confirmez votre nouveau code secret…"
                minLength={8}
                required
              />
            </Field>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              marginTop: 14,
            }}
          >
            <span style={{ fontSize: 12, color: "#334155", fontWeight: 600 }}>
              Étape 3 — Cliquez sur Enregistrer : votre nouveau mot de passe est chiffré dans
              Cloudflare D1 et remplace immédiatement l&apos;ancien.
            </span>
            <button type="submit" className="live-cta" disabled={savingPass}>
              {savingPass
                ? "Enregistrement…"
                : "✅ Étape 3 : Enregistrer mon nouveau mot de passe"}
            </button>
          </div>
        </form>
      )}

      {/* BARRE DE NAVIGATION EXACTE DES 15 PAGES (COMME SUR LA CAPTURE D'ÉCRAN) */}
      <nav className="admin-tabs-shell" aria-label="Menu principal d'administration">
        <div className="admin-tabs-grid">
          {MAIN_TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`admin-tab-item${tab === item.key ? " active" : ""}`}
              onClick={() => {
                if (item.key === "publier") setEditingArticle(null);
                setNotice(null);
                switchTab(item.key);
              }}
            >
              <span>{item.label}</span>
              {item.redBadge !== undefined && (
                <span className="admin-tab-badge">{item.redBadge}</span>
              )}
            </button>
          ))}
        </div>
      </nav>

      {/* État de la base de données Cloudflare D1 */}
      {dbConnected === false && (
        <div
          className="form-card"
          style={{
            marginBottom: 16,
            padding: "12px 16px",
            borderColor: "#FCA5A5",
            background: "#FEF2F2",
            color: "#991B1B",
          }}
        >
          <div style={{ fontSize: 13.5, fontWeight: 800 }}>
            🔴 Base Cloudflare D1 non connectée : {dbError}
          </div>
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
      {loading && <p style={{ fontSize: 13, color: "#64748B", marginBottom: 12 }}>Chargement…</p>}

      {/* 1. PUBLIER UN ARTICLE */}
      {!loading && tab === "publier" && (
        <ArticlePublisher
          key={editingArticle?.id ?? "new"}
          initialArticle={editingArticle}
          types={types}
          onSaved={() => void refreshStats()}
          onCancel={
            editingArticle
              ? () => {
                  setEditingArticle(null);
                  switchTab("gestion-articles");
                }
              : undefined
          }
        />
      )}

      {/* 2. GESTION DES ARTICLES / 3. ARCHIVES PUBLIQUES / 4. ARTICLES À VALIDER */}
      {!loading &&
        (tab === "gestion-articles" ||
          tab === "archives-publiques" ||
          tab === "articles-valider") && (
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
                  {tab === "gestion-articles"
                    ? `Gestion des articles publiés (${filteredPublishedArticles.length})`
                    : tab === "archives-publiques"
                      ? `Archives publiques (${filteredPublishedArticles.length})`
                      : `Articles en attente de validation (${filteredPublishedArticles.length})`}
                </h3>
                <p style={{ fontSize: 12.5, color: "#64748B", marginTop: 2 }}>
                  {tab === "gestion-articles"
                    ? "Modifiez, archivez ou retirez vos articles actuellement visibles en ligne."
                    : tab === "archives-publiques"
                      ? "Articles classés aux archives publiques. Vous pouvez les republier à la Une en un clic."
                      : "Vérifiez la photo, le chapeau et les détails écrits avant de valider la mise en ligne."}
                </p>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <input
                  className="field"
                  style={{ width: 220, marginBottom: 0, padding: "8px 12px" }}
                  placeholder="Rechercher un article…"
                  value={articleSearch}
                  onChange={(e) => setArticleSearch(e.target.value)}
                />
                <button type="button" className="live-cta" onClick={openNewArticlePublisher}>
                  + Publier un article
                </button>
              </div>
            </div>

            <div style={{ display: "grid", gap: 10 }}>
              {filteredPublishedArticles.map((row) => {
                const typeObj = types.find((t) => t.id === Number(row.typeId));
                const idStr = String(row.id);
                return (
                  <div
                    key={idStr}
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
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        flex: 1,
                        minWidth: 240,
                      }}
                    >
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
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 800, color: "#062A4E" }}>
                          {String(row.title)}
                        </div>
                        {Boolean(row.subtitle) && (
                          <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>
                            {String(row.subtitle)}
                          </div>
                        )}
                        <div style={{ fontSize: 11, color: "#64748B", marginTop: 4 }}>
                          {String(row.author || "Rédaction")} • {String(row.publishedAt)} •{" "}
                          {Number(row.views ?? 0)} lectures
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {tab === "articles-valider" && (
                        <button
                          type="button"
                          className="live-cta"
                          style={{ padding: "7px 12px", fontSize: 12 }}
                          onClick={() => void updateArticleStatus(idStr, "published")}
                        >
                          ✓ Valider &amp; Publier
                        </button>
                      )}
                      {tab === "archives-publiques" && (
                        <button
                          type="button"
                          className="btn-navy"
                          style={{ padding: "7px 12px", fontSize: 12 }}
                          onClick={() => void updateArticleStatus(idStr, "published")}
                        >
                          ↺ Republier
                        </button>
                      )}
                      {tab === "gestion-articles" && (
                        <button
                          type="button"
                          className="btn-light"
                          style={{ padding: "7px 12px", fontSize: 12 }}
                          onClick={() => void updateArticleStatus(idStr, "archived")}
                        >
                          🗄️ Archiver
                        </button>
                      )}
                      {tab !== "articles-valider" && (
                        <Link
                          href={`/article/${encodeURIComponent(idStr)}`}
                          target="_blank"
                          className="btn-light"
                          style={{ padding: "7px 12px", fontSize: 12, textDecoration: "none" }}
                        >
                          👁 Voir ↗
                        </Link>
                      )}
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
                        onClick={() => void deleteArticle(idStr)}
                      >
                        Supprimer
                      </button>
                    </div>
                  </div>
                );
              })}
              {filteredPublishedArticles.length === 0 && (
                <p style={{ fontSize: 13, color: "#64748B" }}>
                  Aucun article dans cette section pour le moment.
                </p>
              )}
            </div>
          </div>
        )}

      {/* 5. GENRES D'ACTUALITÉ */}
      {!loading && tab === "genres" && (
        <div style={{ display: "grid", gap: 18 }}>
          <div className="form-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: 17, fontWeight: 800 }}>
                {editing ? "Modifier le genre" : "Ajouter un genre d’actualité"}
              </h3>
              {editing && (
                <button
                  type="button"
                  className="btn-light"
                  onClick={() => {
                    setEditing(null);
                    setForm({});
                  }}
                >
                  + Nouveau genre
                </button>
              )}
            </div>
            <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
              <div className="form-2col">
                <Field label="Nom du genre *">
                  <input
                    className="field"
                    value={String(form.name ?? "")}
                    onChange={(e) => set("name", e.target.value)}
                    placeholder="Ex : Reportage, Grand Dossier, Enquête…"
                  />
                </Field>
                <Field label="Slug (identifiant automatique si vide)">
                  <input
                    className="field"
                    value={String(form.slug ?? "")}
                    onChange={(e) => set("slug", e.target.value)}
                    placeholder="reportage"
                  />
                </Field>
              </div>
              <Field label="Description">
                <input
                  className="field"
                  value={String(form.description ?? "")}
                  onChange={(e) => set("description", e.target.value)}
                />
              </Field>
              <div className="form-2col">
                <Field label="Icône (emoji)">
                  <input
                    className="field"
                    value={String(form.icon ?? "📰")}
                    onChange={(e) => set("icon", e.target.value)}
                  />
                </Field>
                <Field label="Couleur du badge">
                  <input
                    className="field"
                    type="color"
                    value={String(form.color ?? "#077EC0")}
                    onChange={(e) => set("color", e.target.value)}
                  />
                </Field>
              </div>
              <div>
                <button type="button" className="live-cta" onClick={() => void saveGenre()}>
                  {editing ? "Enregistrer les modifications" : "+ Ajouter ce genre d'actualité"}
                </button>
              </div>
            </div>
          </div>

          <div className="form-card">
            <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>
              Genres d’actualité actifs sur le site ({rows.length})
            </h3>
            <div style={{ display: "grid", gap: 8 }}>
              {rows.map((row) => (
                <div
                  key={String(row.id)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    padding: "10px 12px",
                    borderRadius: 12,
                    border: "1px solid #E2E8F0",
                    background: "#F8FAFC",
                  }}
                >
                  <div>
                    <strong style={{ fontSize: 13.5, color: String(row.color || "#062A4E") }}>
                      {String(row.icon)} {String(row.name)}
                    </strong>
                    <div style={{ fontSize: 11.5, color: "#64748B" }}>
                      {String(row.slug)} • {String(row.description ?? "")}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="btn-light"
                      style={{ padding: "6px 11px", fontSize: 12 }}
                      onClick={() => {
                        setEditing(row);
                        setForm({ ...row });
                      }}
                    >
                      Modifier
                    </button>
                    <button
                      type="button"
                      className="btn-navy"
                      style={{ padding: "6px 11px", fontSize: 12, background: "#B91C1C" }}
                      onClick={() => void deleteGenre(row.id)}
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. ÉQUIPE & MODÉRATION (+ CRÉATION FACILE DU MOT DE PASSE PROPRIÉTAIRE) */}
      {!loading && tab === "equipe" && (
        <div style={{ display: "grid", gap: 18 }}>
          {isOwner ? (
            <>
              <form
                onSubmit={(e) => void handleSaveOwnerPassword(e)}
                className="form-card"
                style={{ borderLeft: "5px solid #029BE0" }}
              >
                <div className="sec-kicker">🔑 MON MOT DE PASSE PROPRIÉTAIRE (GUIDÉ PAS À PAS)</div>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: "#062A4E", marginTop: 4 }}>
                  Créer ou modifier mon mot de passe ({admin.email})
                </h3>
                <div className="form-2col" style={{ marginTop: 12 }}>
                  <Field label="1. Nouveau mot de passe (minimum 8 caractères) *">
                    <div style={{ display: "flex", gap: 6 }}>
                      <input
                        className="field"
                        style={{ marginBottom: 0, flex: 1 }}
                        type={showNewPass ? "text" : "password"}
                        value={newPass1}
                        onChange={(e) => setNewPass1(e.target.value)}
                        placeholder="Votre nouveau code secret…"
                        minLength={8}
                        required
                      />
                      <button
                        type="button"
                        className="btn-light"
                        style={{ padding: "8px 12px", fontSize: 12 }}
                        onClick={() => setShowNewPass((p) => !p)}
                      >
                        {showNewPass ? "🙈" : "👁"}
                      </button>
                    </div>
                  </Field>
                  <Field label="2. Confirmer le nouveau mot de passe *">
                    <input
                      className="field"
                      style={{ marginBottom: 0 }}
                      type={showNewPass ? "text" : "password"}
                      value={newPass2}
                      onChange={(e) => setNewPass2(e.target.value)}
                      placeholder="Retapez le même code…"
                      minLength={8}
                      required
                    />
                  </Field>
                </div>
                <div style={{ marginTop: 12 }}>
                  <button type="submit" className="live-cta" disabled={savingPass}>
                    {savingPass ? "Enregistrement…" : "✅ 3. Enregistrer mon mot de passe"}
                  </button>
                </div>
              </form>

              <div className="form-card">
                <h3 style={{ fontSize: 17, fontWeight: 800 }}>
                  👥 Autoriser un nouveau membre de l’équipe (Rédacteur / Modérateur)
                </h3>
                <p style={{ fontSize: 12.5, color: "#475569", marginTop: 4 }}>
                  Seul le propriétaire peut valider et créer un compte avant qu&apos;un membre
                  puisse se connecter à l&apos;administration.
                </p>
                <div className="form-2col" style={{ marginTop: 12 }}>
                  <Field label="Adresse e-mail du membre *">
                    <input
                      className="field"
                      type="email"
                      value={String(form.email ?? "")}
                      onChange={(e) => set("email", e.target.value)}
                      placeholder="journaliste@exemple.com"
                    />
                  </Field>
                  <Field label="Mot de passe attribué (8 caractères min.) *">
                    <input
                      className="field"
                      type="text"
                      value={String(form.password ?? "")}
                      onChange={(e) => set("password", e.target.value)}
                      placeholder="Mot de passe initial"
                    />
                  </Field>
                </div>
                <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8 }}>
                  <select
                    className="field"
                    style={{ maxWidth: 240, marginBottom: 0 }}
                    value={String(form.role ?? "admin")}
                    onChange={(e) => set("role", e.target.value)}
                  >
                    <option value="admin">Rédacteur / Modérateur</option>
                    <option value="owner">Co-Propriétaire</option>
                  </select>
                  <button type="button" className="btn-navy" onClick={() => void createAdminAccount()}>
                    + Ajouter à l&apos;équipe
                  </button>
                </div>
              </div>

              <div className="form-card">
                <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>
                  Membres autorisés de l’équipe ({rows.length})
                </h3>
                <div style={{ display: "grid", gap: 8 }}>
                  {rows.map((row) => {
                    const isMe =
                      Number(row.id) === admin.id ||
                      String(row.email).toLowerCase() === admin.email.toLowerCase();
                    return (
                      <div
                        key={String(row.id)}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "10px 12px",
                          borderRadius: 12,
                          border: "1px solid #E2E8F0",
                          background: "#F8FAFC",
                        }}
                      >
                        <span style={{ fontSize: 13, fontWeight: 700 }}>
                          {String(row.email)}{" "}
                          <span style={{ color: "#077EC0", fontWeight: 800 }}>
                            {String(row.role) === "owner" ? "👑 Propriétaire" : "✍️ Rédaction"}
                          </span>
                          {isMe && <span style={{ color: "#64748B" }}> (vous)</span>}
                        </span>
                        {!isMe && (
                          <button
                            type="button"
                            className="btn-navy"
                            style={{ padding: "6px 10px", fontSize: 12, background: "#B91C1C" }}
                            onClick={() => void removeAdminAccount(row)}
                          >
                            Retirer l&apos;accès
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="form-card">
              <h3 style={{ fontSize: 16, fontWeight: 800 }}>Équipe &amp; Modération</h3>
              <p style={{ fontSize: 13, color: "#475569", marginTop: 6 }}>
                Vous êtes connecté en tant que membre de l&apos;équipe ({admin.email}). La gestion
                des accès est réservée au propriétaire principal du site.
              </p>
            </div>
          )}
        </div>
      )}

      {/* 7. RÉSEAUX SOCIAUX */}
      {!loading && tab === "reseaux-sociaux" && (
        <div className="form-card">
          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#062A4E" }}>
            🌐 Réseaux Sociaux officiels de ZEINI CANAL INFO
          </h3>
          <p style={{ fontSize: 12.5, color: "#64748B", marginTop: 4 }}>
            Enregistrez les liens de vos pages officielles : ils s&apos;affichent automatiquement
            au pied du site. Pour publier une vidéo issue d&apos;un réseau social dans un article
            ou sur la Web TV, collez simplement son lien dans <strong>PUBLIER UN ARTICLE</strong>{" "}
            ou <strong>VIDÉO &amp; PODCAST</strong>.
          </p>
          <div className="form-2col" style={{ marginTop: 14 }}>
            {(
              [
                ["facebook", "Page Facebook officielle", "https://www.facebook.com/…"],
                ["youtube", "Chaîne YouTube officielle", "https://www.youtube.com/@…"],
                ["tiktok", "Compte TikTok officiel", "https://www.tiktok.com/@…"],
                ["instagram", "Compte Instagram officiel", "https://www.instagram.com/…"],
                ["x", "Compte X (Twitter)", "https://x.com/…"],
                ["telegram", "Canal Telegram", "https://t.me/…"],
                ["whatsapp", "Chaîne / Numéro WhatsApp", "https://wa.me/213665947023"],
              ] as const
            ).map(([key, label, ph]) => (
              <Field key={key} label={label}>
                <input
                  className="field"
                  value={socialLinks[key] ?? ""}
                  onChange={(e) =>
                    setSocialLinks((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  placeholder={ph}
                />
              </Field>
            ))}
          </div>
          <div style={{ marginTop: 12 }}>
            <button type="button" className="live-cta" onClick={() => void saveSocialSettings()}>
              💾 Enregistrer les réseaux sociaux
            </button>
          </div>
        </div>
      )}

      {/* 8. NOTIFICATIONS PUSH (& ABONNÉS + FIL CONTINU) */}
      {!loading && tab === "notifications" && (
        <div style={{ display: "grid", gap: 18 }}>
          <div className="form-card">
            <h3 style={{ fontSize: 18, fontWeight: 800, color: "#062A4E" }}>
              🔔 Diffuser une Notification Push / Alerte Info
            </h3>
            <p style={{ fontSize: 12.5, color: "#64748B", marginTop: 4 }}>
              Envoyez une alerte d&apos;information importante et ajoutez-la simultanément au Fil
              d&apos;information continu 24h/24 de la page d&apos;accueil ({subscribersList.length}{" "}
              abonnés inscrits).
            </p>
            <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
              <div className="form-2col">
                <Field label="Titre court / Rubrique de l'alerte *">
                  <input
                    className="field"
                    value={String(form.title ?? "")}
                    onChange={(e) => set("title", e.target.value)}
                    placeholder="Ex : ÉDITION SPÉCIALE • ALGÉRIE"
                  />
                </Field>
                <Field label="Lien cible sur le site">
                  <input
                    className="field"
                    value={String(form.targetUrl ?? "/")}
                    onChange={(e) => set("targetUrl", e.target.value)}
                    placeholder="/ ou /article/..."
                  />
                </Field>
              </div>
              <Field label="Message de la notification *">
                <textarea
                  className="field"
                  rows={3}
                  value={String(form.body ?? "")}
                  onChange={(e) => set("body", e.target.value)}
                  placeholder="Texte de l'alerte envoyée aux lecteurs…"
                />
              </Field>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 700 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.urgent)}
                    onChange={(e) => set("urgent", e.target.checked)}
                  />
                  🔴 Marquer URGENT
                </label>
                <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 700 }}>
                  <input
                    type="checkbox"
                    checked={form.alsoAddToWire !== false}
                    onChange={(e) => set("alsoAddToWire", e.target.checked)}
                  />
                  ⚡ Publier aussi dans le Fil d&apos;information continu 24h/24
                </label>
              </div>
              <div>
                <button type="button" className="live-cta" onClick={() => void sendPushAlert()}>
                  🚀 Diffuser la notification maintenant
                </button>
              </div>
            </div>
          </div>

          <div className="form-card">
            <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>
              Historique des notifications envoyées ({rows.length})
            </h3>
            <div style={{ display: "grid", gap: 8 }}>
              {rows.map((row) => (
                <div
                  key={String(row.id)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                    padding: "10px 12px",
                    borderRadius: 12,
                    border: "1px solid #E2E8F0",
                    background: "#F8FAFC",
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: "#062A4E" }}>
                      {Boolean(row.urgent) && (
                        <span style={{ color: "#DC2626", marginRight: 6 }}>● URGENT</span>
                      )}
                      {String(row.title)}
                    </div>
                    <div style={{ fontSize: 12.5, color: "#334155", marginTop: 2 }}>
                      {String(row.body)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-navy"
                    style={{ padding: "6px 10px", fontSize: 12, background: "#B91C1C" }}
                    onClick={() => void deleteNotification(row.id)}
                  >
                    Supprimer
                  </button>
                </div>
              ))}
              {rows.length === 0 && (
                <p style={{ fontSize: 13, color: "#64748B" }}>Aucune notification envoyée.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 9. COMMENTAIRES */}
      {!loading && tab === "commentaires" && (
        <div className="form-card">
          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#062A4E", marginBottom: 12 }}>
            💬 Modération des commentaires lecteurs ({rows.length})
          </h3>
          <div style={{ display: "grid", gap: 10 }}>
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
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <strong style={{ fontSize: 13.5, color: "#062A4E" }}>
                    {String(row.authorName)} —{" "}
                    <span style={{ color: "#077EC0" }}>{String(row.articleTitle)}</span>
                  </strong>
                  <span style={{ fontSize: 11, fontWeight: 800, color: "#475569" }}>
                    Statut : {String(row.status)}
                  </span>
                </div>
                <p style={{ fontSize: 13, color: "#334155", marginTop: 6 }}>{String(row.content)}</p>
                <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn-light"
                    style={{ padding: "6px 10px", fontSize: 12 }}
                    onClick={() => void moderateComment(row.id, "approved")}
                  >
                    ✓ Approuver
                  </button>
                  <button
                    type="button"
                    className="btn-light"
                    style={{ padding: "6px 10px", fontSize: 12 }}
                    onClick={() => void moderateComment(row.id, "hidden")}
                  >
                    Masquer
                  </button>
                  <button
                    type="button"
                    className="btn-navy"
                    style={{ padding: "6px 10px", fontSize: 12, background: "#B91C1C" }}
                    onClick={() => void deleteComment(row.id)}
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            ))}
            {rows.length === 0 && (
              <p style={{ fontSize: 13, color: "#64748B" }}>
                Aucun commentaire lecteur enregistré pour le moment.
              </p>
            )}
          </div>
        </div>
      )}

      {/* 10. STATISTIQUES (+ RÉINITIALISATION PROPRIÉTAIRE) */}
      {!loading && tab === "statistiques" && (
        <div style={{ display: "grid", gap: 20 }}>
          <div className="articles-grid">
            {[
              ["👁", "Lectures totales d'articles", stats.totalViews ?? 0, "gestion-articles"],
              ["📰", "Articles publiés en ligne", stats.articles ?? 0, "gestion-articles"],
              ["🔴", "Articles à valider", stats.articlesPending ?? 0, "articles-valider"],
              ["🗄️", "Archives publiques", stats.articlesArchived ?? 0, "archives-publiques"],
              ["🎬", "Vidéos & Podcasts", stats.videoPodcast ?? 0, "video-podcast"],
              ["🖼️", "Images stockées (Base D1)", stats.images ?? 0, "images"],
              ["💬", "Commentaires lecteurs", stats.comments ?? 0, "commentaires"],
              ["📩", "Propositions privées", stats.tips ?? 0, "propositions"],
              ["✉️", "Correspondances reçues", stats.correspondences ?? 0, "correspondance"],
            ].map(([icon, label, value, target]) => (
              <button
                key={String(label)}
                type="button"
                className="form-card"
                style={{ textAlign: "center", cursor: "pointer" }}
                onClick={() => switchTab(target as Tab)}
              >
                <div style={{ fontSize: 28 }}>{icon}</div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "#062A4E" }}>{value}</div>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: "#64748B" }}>{label}</div>
              </button>
            ))}
          </div>

          {topArticles.length > 0 && (
            <div className="form-card">
              <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>
                🏆 Articles les plus lus
              </h3>
              <div style={{ display: "grid", gap: 8 }}>
                {topArticles.map((art) => (
                  <div
                    key={String(art.id)}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 10,
                      padding: "10px 12px",
                      borderRadius: 10,
                      background: "#F8FAFC",
                      border: "1px solid #E2E8F0",
                    }}
                  >
                    <span style={{ fontSize: 13, fontWeight: 700, color: "#062A4E" }}>
                      {String(art.title)}
                    </span>
                    <strong style={{ fontSize: 12.5, color: "#077EC0", whiteSpace: "nowrap" }}>
                      {Number(art.views ?? 0)} lectures
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          )}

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
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: "#062A4E" }}>
                    🧹 Réinitialiser les données de test pour démarrer vos vraies publications
                  </h3>
                  <p style={{ fontSize: 12.5, color: "#475569", marginTop: 4, maxWidth: 680 }}>
                    Efface tous les articles et vidéos de démonstration sans toucher à votre compte
                    propriétaire ni aux genres d’actualité.
                  </p>
                </div>
                {!confirmResetOpen && (
                  <button
                    type="button"
                    className="btn-navy"
                    style={{ background: "#B91C1C" }}
                    onClick={() => setConfirmResetOpen(true)}
                  >
                    🧹 Réinitialiser les tests
                  </button>
                )}
              </div>

              {confirmResetOpen && (
                <div style={{ marginTop: 12, padding: 14, borderRadius: 12, background: "#FFFFFF", border: "1px solid #FCA5A5" }}>
                  <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12.5, fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={clearSubsOnReset}
                      onChange={(e) => setClearSubsOnReset(e.target.checked)}
                    />
                    Effacer aussi les abonnés newsletter de test
                  </label>
                  <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn-navy"
                      style={{ background: "#DC2626" }}
                      disabled={resetPending}
                      onClick={() => void executeResetDemoData()}
                    >
                      {resetPending ? "Suppression…" : "✓ Confirmer la réinitialisation"}
                    </button>
                    <button type="button" className="btn-light" onClick={() => setConfirmResetOpen(false)}>
                      Annuler
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 11. PROPOSITIONS PRIVÉES */}
      {!loading && tab === "propositions" && (
        <div className="form-card">
          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#062A4E", marginBottom: 12 }}>
            📩 Propositions privées &amp; Sujets terrain ({rows.length})
          </h3>
          <div style={{ display: "grid", gap: 10 }}>
            {rows.map((row) => (
              <div
                key={String(row.id)}
                style={{
                  border: "1px solid #E2E8F0",
                  borderRadius: 12,
                  padding: 14,
                  background: "#F8FAFC",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <strong style={{ fontSize: 13.5 }}>
                    {String(row.name || "Source citoyenne")} — {String(row.location || "Algérie")}
                  </strong>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: String(row.status) === "nouveau" ? "#DC2626" : "#047857",
                    }}
                  >
                    {String(row.status).toUpperCase()}
                  </span>
                </div>
                <p style={{ fontSize: 13, color: "#334155", marginTop: 6 }}>{String(row.message)}</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                  <button
                    type="button"
                    className="live-cta"
                    style={{ padding: "6px 12px", fontSize: 12 }}
                    onClick={() => convertProposalToDraft(row)}
                  >
                    ✍️ Transformer en article
                  </button>
                  <button
                    type="button"
                    className="btn-light"
                    style={{ padding: "6px 10px", fontSize: 12 }}
                    onClick={() => void updateProposalStatus(row.id, "traité")}
                  >
                    ✓ Marquer traité
                  </button>
                  <button
                    type="button"
                    className="btn-navy"
                    style={{ padding: "6px 10px", fontSize: 12, background: "#B91C1C" }}
                    onClick={() => void deleteProposal(row.id)}
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            ))}
            {rows.length === 0 && (
              <p style={{ fontSize: 13, color: "#64748B" }}>
                Aucune proposition privée en attente.
              </p>
            )}
          </div>
        </div>
      )}

      {/* 12. CORRESPONDANCE */}
      {!loading && tab === "correspondance" && (
        <div className="form-card">
          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#062A4E", marginBottom: 12 }}>
            ✉️ Correspondance officielle de la rédaction ({rows.length})
          </h3>
          <div style={{ display: "grid", gap: 10 }}>
            {rows.map((row) => (
              <div
                key={String(row.id)}
                style={{
                  border: "1px solid #E2E8F0",
                  borderRadius: 12,
                  padding: 14,
                  background: "#F8FAFC",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <strong style={{ fontSize: 14, color: "#062A4E" }}>
                      {String(row.subject || "Correspondance")}
                    </strong>
                    <div style={{ fontSize: 12, color: "#64748B" }}>
                      De : {String(row.senderName || "Expéditeur")}{" "}
                      {row.senderEmail ? `<${String(row.senderEmail)}>` : ""}
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: String(row.status) === "non_lu" ? "#DC2626" : "#047857",
                    }}
                  >
                    {String(row.status) === "non_lu" ? "● NON LU" : String(row.status).toUpperCase()}
                  </span>
                </div>
                <p style={{ fontSize: 13, color: "#334155", marginTop: 8 }}>{String(row.message)}</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                  {Boolean(row.senderEmail) && (
                    <a
                      href={`mailto:${String(row.senderEmail)}?subject=Re:%20${encodeURIComponent(String(row.subject ?? ""))}`}
                      className="btn-navy"
                      style={{ padding: "6px 12px", fontSize: 12, textDecoration: "none" }}
                    >
                      ✉ Répondre par e-mail
                    </a>
                  )}
                  <button
                    type="button"
                    className="btn-light"
                    style={{ padding: "6px 10px", fontSize: 12 }}
                    onClick={() => void updateCorrespondenceStatus(row.id, "traite")}
                  >
                    ✓ Marquer traité
                  </button>
                  <button
                    type="button"
                    className="btn-navy"
                    style={{ padding: "6px 10px", fontSize: 12, background: "#B91C1C" }}
                    onClick={() => void deleteCorrespondence(row.id)}
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            ))}
            {rows.length === 0 && (
              <p style={{ fontSize: 13, color: "#64748B" }}>Aucune correspondance reçue.</p>
            )}
          </div>
        </div>
      )}

      {/* 13. VIDÉO & PODCAST */}
      {!loading && tab === "video-podcast" && (
        <div style={{ display: "grid", gap: 18 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className={`pill-btn${mediaSubMode === "video" ? " active" : ""}`}
              onClick={() => {
                setMediaSubMode("video");
                setEditing(null);
                setForm({});
              }}
            >
              🎬 Vidéos &amp; Liens Réseaux Sociaux ({broadcastsList.length})
            </button>
            <button
              type="button"
              className={`pill-btn${mediaSubMode === "podcast" ? " active" : ""}`}
              onClick={() => {
                setMediaSubMode("podcast");
                setEditing(null);
                setForm({});
              }}
            >
              🎙️ Podcasts &amp; Audios MP3/MP4/WAV ({audiosList.length})
            </button>
          </div>

          {mediaSubMode === "video" ? (
            <>
              <div className="form-card">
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
                <h3 style={{ fontSize: 17, fontWeight: 800, color: "#062A4E" }}>
                  🎬 Publier une Vidéo (Réseau Social ou Fichier toutes versions)
                </h3>
                <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
                  <Field label="Titre de la vidéo *">
                    <input
                      className="field"
                      value={String(form.title ?? "")}
                      onChange={(e) => set("title", e.target.value)}
                      placeholder="Ex : Grand Journal / Reportage terrain"
                    />
                  </Field>
                  <Field label="Lien vidéo Réseau Social (YouTube, Facebook, TikTok, Instagram, X…) ou fichier importé *">
                    <input
                      className="field"
                      value={String(form.videoUrl ?? "")}
                      onChange={(e) => void handlePasteBroadcastVideoUrl(e.target.value)}
                      placeholder="Collez le lien de la vidéo ou cliquez sur Importer ci-dessous…"
                    />
                  </Field>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn-navy"
                      style={{ padding: "8px 14px", fontSize: 12 }}
                      disabled={uploadPct !== null}
                      onClick={() => videoFileRef.current?.click()}
                    >
                      {uploadPct !== null
                        ? `Téléversement (${uploadPct}%)…`
                        : "📹 Importer un fichier vidéo (MP4, WebM, MOV, toutes versions)"}
                    </button>
                    <button
                      type="button"
                      className="btn-light"
                      style={{ padding: "8px 14px", fontSize: 12 }}
                      disabled={thumbPct !== null}
                      onClick={() => videoThumbRef.current?.click()}
                    >
                      {thumbPct !== null ? `Image (${thumbPct}%)…` : "🖼️ Miniature personnalisée"}
                    </button>
                  </div>
                  {Boolean(form.videoUrl) && (
                    <VideoEmbedPlayer
                      url={String(form.videoUrl)}
                      title={String(form.title ?? "Aperçu")}
                      poster={String(form.thumbnail ?? "")}
                    />
                  )}
                  <div className="form-2col">
                    <Field label="Nom de l'émission">
                      <input
                        className="field"
                        value={String(form.showName ?? "")}
                        onChange={(e) => set("showName", e.target.value)}
                        placeholder="LE GRAND JOURNAL"
                      />
                    </Field>
                    <Field label="Durée">
                      <input
                        className="field"
                        value={String(form.duration ?? "")}
                        onChange={(e) => set("duration", e.target.value)}
                        placeholder="EN DIRECT ou 26:12"
                      />
                    </Field>
                  </div>
                  <Field label="Résumé">
                    <textarea
                      className="field"
                      rows={2}
                      value={String(form.summary ?? "")}
                      onChange={(e) => set("summary", e.target.value)}
                    />
                  </Field>
                  <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 800 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(form.isLive)}
                      onChange={(e) => set("isLive", e.target.checked)}
                    />
                    🔴 Diffusion EN DIRECT
                  </label>
                  <div>
                    <button type="button" className="live-cta" onClick={() => void saveBroadcastVideo()}>
                      {editing ? "💾 Enregistrer" : "🚀 Publier la vidéo"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="form-card">
                <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>
                  Vidéos en ligne ({broadcastsList.length})
                </h3>
                <div style={{ display: "grid", gap: 8 }}>
                  {broadcastsList.map((v) => (
                    <div
                      key={String(v.id)}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        padding: "10px 12px",
                        borderRadius: 12,
                        border: "1px solid #E2E8F0",
                        background: "#F8FAFC",
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: 13.5, color: "#062A4E" }}>{String(v.title)}</strong>
                        <div style={{ fontSize: 11.5, color: "#64748B" }}>
                          {String(v.showName)} • {String(v.duration)}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="btn-light"
                          style={{ padding: "6px 10px", fontSize: 12 }}
                          onClick={() => {
                            setEditing(v);
                            setForm({ ...v });
                          }}
                        >
                          Modifier
                        </button>
                        <button
                          type="button"
                          className="btn-navy"
                          style={{ padding: "6px 10px", fontSize: 12, background: "#B91C1C" }}
                          onClick={() => void deleteBroadcastVideo(v.id)}
                        >
                          Supprimer
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="form-card">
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
                <h3 style={{ fontSize: 17, fontWeight: 800, color: "#062A4E" }}>
                  🎙️ Publier un Podcast / Audio (MP3, MP4/M4A, WAV/WAVE &amp; toutes versions)
                </h3>
                <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
                  <Field label="Titre du podcast / bulletin audio *">
                    <input
                      className="field"
                      value={String(form.title ?? "")}
                      onChange={(e) => set("title", e.target.value)}
                      placeholder="Ex : Podcast du soir — Édition bilingue"
                    />
                  </Field>
                  <Field label="Fichier ou lien Audio *">
                    <input
                      className="field"
                      value={String(form.audioUrl ?? "")}
                      onChange={(e) => set("audioUrl", e.target.value)}
                      placeholder="Importez un fichier MP3/MP4/WAV ci-dessous ou collez un lien…"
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
                      title={String(form.title ?? "Aperçu")}
                      subtitle={String(form.speaker ?? "")}
                    />
                  )}
                  <div className="form-2col">
                    <Field label="Intervenant / Journaliste">
                      <input
                        className="field"
                        value={String(form.speaker ?? "")}
                        onChange={(e) => set("speaker", e.target.value)}
                        placeholder="Rédaction ZEINI CANAL INFO"
                      />
                    </Field>
                    <Field label="Durée">
                      <input
                        className="field"
                        value={String(form.duration ?? "")}
                        onChange={(e) => set("duration", e.target.value)}
                        placeholder="12:30"
                      />
                    </Field>
                  </div>
                  <Field label="Description">
                    <textarea
                      className="field"
                      rows={2}
                      value={String(form.description ?? "")}
                      onChange={(e) => set("description", e.target.value)}
                    />
                  </Field>
                  <div>
                    <button
                      type="button"
                      className="live-cta"
                      onClick={() => void savePodcastAudio("video-podcast")}
                    >
                      🚀 Publier l&apos;audio / podcast
                    </button>
                  </div>
                </div>
              </div>

              <div className="form-card">
                <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>
                  Podcasts &amp; Audios publiés ({audiosList.length})
                </h3>
                <div style={{ display: "grid", gap: 8 }}>
                  {audiosList.map((a) => (
                    <div
                      key={String(a.id)}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        padding: "10px 12px",
                        borderRadius: 12,
                        border: "1px solid #E2E8F0",
                        background: "#F8FAFC",
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: 13.5, color: "#062A4E" }}>{String(a.title)}</strong>
                        <div style={{ fontSize: 11.5, color: "#64748B" }}>
                          {String(a.speaker)} • {String(a.duration || "Audio")}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn-navy"
                        style={{ padding: "6px 10px", fontSize: 12, background: "#B91C1C" }}
                        onClick={() => void deletePodcastAudio(a.id, "video-podcast")}
                      >
                        Supprimer
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* 14. ÉMISSIONS RADIO (& GRILLE DES PROGRAMMES) */}
      {!loading && tab === "emissions-radio" && (
        <div style={{ display: "grid", gap: 18 }}>
          <div className="form-card">
            <h3 style={{ fontSize: 17, fontWeight: 800, color: "#062A4E" }}>
              📻 Programmation des Émissions Radio &amp; Antenne
            </h3>
            <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
              <div className="form-2col">
                <Field label="Horaire de diffusion *">
                  <input
                    className="field"
                    value={String(form.timeLabel ?? "")}
                    onChange={(e) => set("timeLabel", e.target.value)}
                    placeholder="🕒 20:00"
                  />
                </Field>
                <Field label="Titre de l'émission radio / TV *">
                  <input
                    className="field"
                    value={String(form.title ?? "")}
                    onChange={(e) => set("title", e.target.value)}
                    placeholder="Ex : Le Grand Journal Bilingue"
                  />
                </Field>
              </div>
              <Field label="Format / Animateur / Description">
                <input
                  className="field"
                  value={String(form.description ?? "")}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder="Direct • Bulletin & Invités"
                />
              </Field>
              <div>
                <button type="button" className="live-cta" onClick={() => void saveRadioScheduleSlot()}>
                  {editing ? "Enregistrer les modifications" : "+ Ajouter cette émission"}
                </button>
              </div>
            </div>
          </div>

          <div className="form-card">
            <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>
              Grille des émissions programmées ({rows.length})
            </h3>
            <div style={{ display: "grid", gap: 8 }}>
              {rows.map((r) => (
                <div
                  key={String(r.id)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    padding: "10px 12px",
                    borderRadius: 12,
                    border: "1px solid #E2E8F0",
                    background: "#F8FAFC",
                  }}
                >
                  <div>
                    <strong style={{ fontSize: 13.5, color: "#062A4E" }}>
                      {String(r.timeLabel)} — {String(r.title)}
                    </strong>
                    <div style={{ fontSize: 12, color: "#64748B" }}>{String(r.description)}</div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="btn-light"
                      style={{ padding: "6px 10px", fontSize: 12 }}
                      onClick={() => {
                        setEditing(r);
                        setForm({ ...r });
                      }}
                    >
                      Modifier
                    </button>
                    <button
                      type="button"
                      className="btn-navy"
                      style={{ padding: "6px 10px", fontSize: 12, background: "#B91C1C" }}
                      onClick={() => void deleteRadioScheduleSlot(r.id)}
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 15. ACCÈS RADIO (DIRECT STREAMING, STATUT ANTENNE & FICHIER CONTINU) */}
      {!loading && tab === "acces-radio" && (
        <div className="form-card">
          <input
            ref={radioAudioFileRef}
            type="file"
            accept="audio/*,video/mp4,.mp3,.mp4,.m4a,.wav,.wave,.ogg,.aac,.flac"
            style={{ display: "none" }}
            onChange={(e) => void handleRadioStreamFileUpload(e.target.files?.[0])}
          />
          <h3 style={{ fontSize: 18, fontWeight: 800, color: "#062A4E" }}>
            📡 Accès Radio &amp; Contrôle du Direct
          </h3>
          <p style={{ fontSize: 12.5, color: "#64748B", marginTop: 4 }}>
            Pilotez le bouton <strong>📻 Radio</strong> situé tout en haut du site : connectez un
            flux Icecast / Shoutcast / HLS en direct ou importez un fichier audio MP3/WAV/MP4 diffusé
            à l&apos;antenne.
          </p>

          <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
            <div className="form-2col">
              <Field label="Nom de la station Radio">
                <input
                  className="field"
                  value={radioConfig.stationName ?? "ZEINI CANAL INFO RADIO"}
                  onChange={(e) =>
                    setRadioConfig((prev) => ({ ...prev, stationName: e.target.value }))
                  }
                />
              </Field>
              <Field label="Nombre d'auditeurs affichés">
                <input
                  className="field"
                  type="number"
                  value={radioLiveState.listeners}
                  onChange={(e) =>
                    setRadioLiveState((prev) => ({
                      ...prev,
                      listeners: Number(e.target.value) || 0,
                    }))
                  }
                />
              </Field>
            </div>

            <Field label="URL du flux Streaming Radio (Icecast / MP3 / M3U8) ou fichier audio importé">
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <input
                  className="field"
                  style={{ flex: 1, minWidth: 240, marginBottom: 0 }}
                  value={radioConfig.streamUrl ?? ""}
                  onChange={(e) =>
                    setRadioConfig((prev) => ({ ...prev, streamUrl: e.target.value }))
                  }
                  placeholder="https://stream.exemple.com/live.mp3 ou importez un audio…"
                />
                <button
                  type="button"
                  className="btn-navy"
                  style={{ padding: "8px 14px", fontSize: 12 }}
                  disabled={uploadPct !== null}
                  onClick={() => radioAudioFileRef.current?.click()}
                >
                  {uploadPct !== null
                    ? `Import (${uploadPct}%)…`
                    : "🎵 Importer un audio d'antenne"}
                </button>
              </div>
            </Field>

            {Boolean(radioConfig.streamUrl) && (
              <AudioEmbedPlayer
                url={radioConfig.streamUrl!}
                title={radioConfig.stationName || "Flux Radio ZEINI CANAL INFO"}
                subtitle="Test d'écoute en direct"
              />
            )}

            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13.5, fontWeight: 800 }}>
              <input
                type="checkbox"
                checked={radioLiveState.isOnAir}
                onChange={(e) =>
                  setRadioLiveState((prev) => ({ ...prev, isOnAir: e.target.checked }))
                }
              />
              🟢 Antenne Radio ACTIVE (« EN DIRECT » sur le site)
            </label>

            <div>
              <button type="button" className="live-cta" onClick={() => void saveRadioAccessSettings()}>
                💾 Enregistrer la configuration Accès Radio
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BANQUE D'IMAGES D1 (ACCESSIBLE DEPUIS LE BOUTON DU HAUT) */}
      {!loading && tab === "images" && (
        <div style={{ display: "grid", gap: 18 }}>
          <div className="form-card">
            <h3 style={{ fontSize: 18, fontWeight: 800, color: "#062A4E" }}>
              🖼️ Banque d&apos;images dans Cloudflare D1 ({rows.length})
            </h3>
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*,.jpg,.jpeg,.jfif,.png,.webp,.avif,.gif,.svg,.bmp,.ico,.tif,.tiff,.heic,.heif"
              style={{ display: "none" }}
              onChange={(e) => void handleGalleryImageUpload(e.target.files?.[0])}
            />
            <div className="form-2col" style={{ marginTop: 12 }}>
              <Field label="Titre de l'image">
                <input
                  className="field"
                  value={String(form.title ?? "")}
                  onChange={(e) => set("title", e.target.value)}
                />
              </Field>
              <Field label="Légende / Crédit">
                <input
                  className="field"
                  value={String(form.caption ?? "")}
                  onChange={(e) => set("caption", e.target.value)}
                />
              </Field>
            </div>
            <button
              type="button"
              className="live-cta"
              disabled={uploadPct !== null}
              onClick={() => galleryInputRef.current?.click()}
            >
              {uploadPct !== null
                ? `Enregistrement (${uploadPct}%)…`
                : "📁 Importer une image dans la base D1 (toutes dimensions)"}
            </button>
          </div>

          <div className="form-card">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                gap: 14,
              }}
            >
              {rows.map((row) => (
                <div
                  key={String(row.id)}
                  style={{
                    border: "1px solid #E2E8F0",
                    borderRadius: 12,
                    overflow: "hidden",
                    background: "#F8FAFC",
                  }}
                >
                  <div style={{ aspectRatio: "16 / 10", background: "#0F172A" }}>
                    <img
                      src={String(row.url ?? "")}
                      alt={String(row.title ?? "")}
                      style={{ width: "100%", height: "100%", objectFit: "contain" }}
                    />
                  </div>
                  <div style={{ padding: 10 }}>
                    <div style={{ fontSize: 13, fontWeight: 800, color: "#062A4E" }}>
                      {String(row.title || row.id)}
                    </div>
                    <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                      <button
                        type="button"
                        className="btn-navy"
                        style={{ padding: "6px 10px", fontSize: 11, flex: 1 }}
                        onClick={() => selectImageForArticle(row)}
                      >
                        ✍️ Utiliser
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
                </div>
              ))}
              {rows.length === 0 && (
                <p style={{ fontSize: 13, color: "#64748B" }}>Aucune image enregistrée.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
