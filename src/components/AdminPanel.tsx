"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ArticlePublisher, { type EditableArticle } from "@/components/ArticlePublisher";
import ZeiniLogo from "@/components/ZeiniLogo";
import type { ArticleTypeRow } from "@/lib/site-types";

type Tab =
  | "overview"
  | "publier"
  | "articles"
  | "types"
  | "broadcasts"
  | "ticker"
  | "schedule"
  | "tips"
  | "subscribers"
  | "admins";

type AnyRow = Record<string, unknown> & { id: string | number };

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: "overview", label: "Aperçu", icon: "📊" },
  { key: "publier", label: "Publier une info", icon: "✍️" },
  { key: "articles", label: "Articles publiés", icon: "📰" },
  { key: "types", label: "Types d'articles", icon: "🏷️" },
  { key: "broadcasts", label: "Émissions", icon: "📺" },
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
  const [rows, setRows] = useState<AnyRow[]>([]);
  const [types, setTypes] = useState<ArticleTypeRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<AnyRow | null>(null);
  const [editingArticle, setEditingArticle] = useState<EditableArticle | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});

  const load = useCallback(async (nextTab: Tab) => {
    setLoading(true);
    setError(null);
    try {
      if (nextTab === "overview") {
        const payload = await api("/api/admin/stats");
        setStats(payload.stats as Record<string, number>);
      } else if (nextTab === "publier") {
        const typePayload = await api("/api/admin/types");
        setTypes((typePayload.types as ArticleTypeRow[]) ?? []);
      } else {
        const key =
          nextTab === "articles"
            ? "articles"
            : nextTab === "types"
              ? "types"
              : nextTab === "broadcasts"
                ? "broadcasts"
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
        if (!cancelled) setStats(payload.stats as Record<string, number>);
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
      setNotice("Enregistré.");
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

  const set = (key: string, value: unknown) => setForm((prev) => ({ ...prev, [key]: value }));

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
          <Link className="btn-light" href="/admin/publier" style={{ textDecoration: "none" }}>
            ↗ Page de publication
          </Link>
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

      {/* ONGLET APERÇU */}
      {!loading && tab === "overview" && (
        <div style={{ display: "grid", gap: 20 }}>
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
              <div className="sec-kicker">✍️ PUBLICATION D&apos;INFORMATIONS</div>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: "#062A4E", marginTop: 4 }}>
                Publier un nouvel article ou une information
              </h2>
              <p style={{ fontSize: 13, color: "#475569", marginTop: 4, maxWidth: 680 }}>
                Accédez à la salle de publication complète avec{" "}
                <strong>la place de la photo</strong> (import mobile/PC ou lien),{" "}
                <strong>la place du chapeau</strong> et{" "}
                <strong>la place des détails de l&apos;article</strong>.
              </p>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button type="button" className="live-cta" onClick={openNewArticlePublisher}>
                ✍️ Publier maintenant
              </button>
              <Link className="btn-navy" href="/admin/publier" style={{ textDecoration: "none" }}>
                Ouvrir /admin/publier ↗
              </Link>
            </div>
          </div>

          {stats && (
            <div className="articles-grid">
              {[
                ["📰", "Articles", stats.articles, "articles"],
                ["🏷️", "Types d'articles", stats.types, "types"],
                ["📺", "Émissions", stats.broadcasts, "broadcasts"],
                ["⚡", "Fil continu", stats.ticker, "ticker"],
                ["💬", "Témoignages", stats.tips, "tips"],
                ["📬", "Abonnés", stats.subscribers, "subscribers"],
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
        </div>
      )}

      {/* ONGLET STUDIO DE PUBLICATION D'ARTICLES / INFORMATIONS */}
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
                Gérez les articles en ligne, modifiez leur photo, leur chapeau ou leurs détails.
              </p>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button type="button" className="live-cta" onClick={openNewArticlePublisher}>
                + Publier un nouvel article
              </button>
              <Link className="btn-light" href="/admin/publier" style={{ textDecoration: "none" }}>
                Page dédiée ↗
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
              <p style={{ fontSize: 13, color: "#64748B" }}>Aucun article publié pour le moment.</p>
            )}
          </div>
        </div>
      )}

      {/* AUTRES ONGLETS DE GESTION : TYPES, ÉMISSIONS, FIL CONTINU, GRILLE TV */}
      {!loading &&
        (tab === "types" || tab === "broadcasts" || tab === "ticker" || tab === "schedule") && (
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
                <h3 style={{ fontSize: 16, fontWeight: 800 }}>
                  {editing ? "Modifier" : "Nouveau"} — {TABS.find((t) => t.key === tab)?.label}
                </h3>
                <button type="button" className="btn-light" onClick={startCreate}>
                  + Nouveau
                </button>
              </div>

              <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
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

                {tab === "broadcasts" && (
                  <>
                    <Field label="Titre *">
                      <input
                        className="field"
                        value={String(form.title ?? "")}
                        onChange={(e) => set("title", e.target.value)}
                      />
                    </Field>
                    <div className="form-2col">
                      <Field label="Nom de l'émission">
                        <input
                          className="field"
                          value={String(form.showName ?? "")}
                          onChange={(e) => set("showName", e.target.value)}
                        />
                      </Field>
                      <Field label="Durée">
                        <input
                          className="field"
                          value={String(form.duration ?? "")}
                          onChange={(e) => set("duration", e.target.value)}
                          placeholder="52:18 ou EN DIRECT"
                        />
                      </Field>
                    </div>
                    <div className="form-2col">
                      <Field label="Présentateur">
                        <input
                          className="field"
                          value={String(form.presenter ?? "")}
                          onChange={(e) => set("presenter", e.target.value)}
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
                    <Field label="URL de la miniature">
                      <input
                        className="field"
                        value={String(form.thumbnail ?? "")}
                        onChange={(e) => set("thumbnail", e.target.value)}
                        placeholder="https://…"
                      />
                    </Field>
                    <Field label="Résumé">
                      <textarea
                        className="field"
                        rows={3}
                        value={String(form.summary ?? "")}
                        onChange={(e) => set("summary", e.target.value)}
                      />
                    </Field>
                    <Field label="Points clés (un par ligne)">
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
                      style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 700 }}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(form.isLive)}
                        onChange={(e) => set("isLive", e.target.checked)}
                      />
                      Diffusion en direct
                    </label>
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
                      style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 700 }}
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
                  <button type="button" className="btn-navy" onClick={() => void save()}>
                    {editing ? "Enregistrer les modifications" : "Créer"}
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
                            ? `${String(row.showName)} • ${String(row.duration)}`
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
                  <p style={{ fontSize: 13, color: "#64748B" }}>Aucun élément.</p>
                )}
              </div>
            </div>
          </div>
        )}

      {/* ONGLET ADMINISTRATEURS (PROPRIÉTAIRE UNIQUEMENT) */}
      {!loading && tab === "admins" && isOwner && (
        <div style={{ display: "grid", gap: 18 }}>
          <div className="form-card">
            <h3 style={{ fontSize: 16, fontWeight: 800 }}>👑 Ajouter un administrateur</h3>
            <p style={{ fontSize: 13, color: "#475569", marginTop: 6 }}>
              Seul le propriétaire peut créer des comptes administrateurs. La personne pourra
              ensuite se connecter avec son e-mail et son mot de passe pour publier des articles.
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
                    {Number(row.id) === admin.id && (
                      <span style={{ color: "#64748B" }}> (vous)</span>
                    )}
                  </span>
                  {Number(row.id) !== admin.id && (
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
