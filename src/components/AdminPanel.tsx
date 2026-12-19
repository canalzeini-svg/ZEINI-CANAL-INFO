"use client";

import { useCallback, useEffect, useState } from "react";
import ZeiniLogo from "@/components/ZeiniLogo";

type Tab =
  | "overview"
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
  { key: "articles", label: "Articles", icon: "📰" },
  { key: "types", label: "Types d'articles", icon: "🏷️" },
  { key: "broadcasts", label: "Émissions", icon: "📺" },
  { key: "ticker", label: "Flash", icon: "⚡" },
  { key: "schedule", label: "Grille TV", icon: "🕒" },
  { key: "tips", label: "Témoignages", icon: "💬" },
  { key: "subscribers", label: "Abonnés", icon: "📬" },
];

const RUBRICS = ["Sahara & Sahel", "Société & Nation", "Culture & Tifinagh", "Économie & Eau", "Diaspora & Jeunesse"];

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

export default function AdminPanel({ admin }: { admin: { id: number; email: string; role: string } }) {
  const isOwner = admin.role === "owner";
  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [rows, setRows] = useState<AnyRow[]>([]);
  const [types, setTypes] = useState<AnyRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<AnyRow | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});

  const load = useCallback(async (nextTab: Tab) => {
    setLoading(true);
    setError(null);
    try {
      if (nextTab === "overview") {
        const payload = await api("/api/admin/stats");
        setStats(payload.stats as Record<string, number>);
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
          setTypes((typePayload.types as AnyRow[]) ?? []);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chargement impossible.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(tab);
  }, [tab, load]);

  function startCreate() {
    setEditing(null);
    setForm({});
  }

  function startEdit(row: AnyRow) {
    setEditing(row);
    setForm({ ...row });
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
      } else if (tab === "articles") {
        const payload = {
          ...form,
          content: typeof form.content === "string" ? form.content.split("\n").filter(Boolean) : form.content,
          tags: typeof form.tags === "string" ? String(form.tags).split(",").map((t) => t.trim()).filter(Boolean) : form.tags,
          typeId: form.typeId === "" || form.typeId === undefined ? null : Number(form.typeId),
          featured: Boolean(form.featured),
        };
        if (editing) {
          await api(`/api/admin/articles/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        } else {
          await api("/api/admin/articles", { method: "POST", body: JSON.stringify(payload) });
        }
      } else if (tab === "broadcasts") {
        const payload = {
          ...form,
          keyPoints: typeof form.keyPoints === "string" ? String(form.keyPoints).split("\n").filter(Boolean) : form.keyPoints,
          isLive: Boolean(form.isLive),
        };
        if (editing) {
          await api(`/api/admin/broadcasts/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        } else {
          await api("/api/admin/broadcasts", { method: "POST", body: JSON.stringify(payload) });
        }
      } else if (tab === "ticker") {
        const payload = { ...form, urgent: Boolean(form.urgent) };
        if (editing) {
          await api(`/api/admin/ticker/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        } else {
          await api("/api/admin/ticker", { method: "POST", body: JSON.stringify(payload) });
        }
      } else if (tab === "schedule") {
        if (editing) {
          await api(`/api/admin/schedule/${editing.id}`, { method: "PUT", body: JSON.stringify(form) });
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
      await api("/api/admin/tips", { method: "PATCH", body: JSON.stringify({ id: row.id, status }) });
      await load(tab);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action impossible.");
    }
  }

  async function createAdmin() {
    setError(null);
    try {
      await api("/api/admin/admins", { method: "POST", body: JSON.stringify(form) });
      setNotice("Administrateur créé. Il peut maintenant se connecter avec son e-mail et son mot de passe.");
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
            <div style={{ fontSize: 12, color: "#BAE6FD" }}>Gestion des contenus — Région : Algérie</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <a className="btn-light" href="/" style={{ textDecoration: "none" }}>
            ← Voir le site
          </a>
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
              setTab(item.key);
              startCreate();
            }}
          >
            {item.icon} {item.label}
          </button>
        ))}
      </nav>

      {error && <p className="form-status err" style={{ marginBottom: 12 }}>⚠ {error}</p>}
      {notice && <p className="form-status ok" style={{ marginBottom: 12 }}>✓ {notice}</p>}
      {loading && <p style={{ fontSize: 13, color: "#64748B" }}>Chargement…</p>}

      {!loading && tab === "overview" && stats && (
        <div className="articles-grid">
          {[
            ["📰", "Articles", stats.articles],
            ["🏷️", "Types d'articles", stats.types],
            ["📺", "Émissions", stats.broadcasts],
            ["⚡", "Flash", stats.ticker],
            ["💬", "Témoignages", stats.tips],
            ["📬", "Abonnés", stats.subscribers],
          ].map(([icon, label, value]) => (
            <div key={String(label)} className="form-card" style={{ textAlign: "center" }}>
              <div style={{ fontSize: 30 }}>{icon}</div>
              <div style={{ fontSize: 30, fontWeight: 800, color: "#062A4E" }}>{value}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#64748B" }}>{label}</div>
            </div>
          ))}
        </div>
      )}

      {!loading && (tab === "articles" || tab === "types" || tab === "broadcasts" || tab === "ticker" || tab === "schedule") && (
        <div style={{ display: "grid", gap: 18 }}>
          <div className="form-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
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
                    <input className="field" value={String(form.name ?? "")} onChange={(e) => set("name", e.target.value)} placeholder="Ex : Reportage" />
                  </Field>
                  <Field label="Slug (identifiant technique)">
                    <input className="field" value={String(form.slug ?? "")} onChange={(e) => set("slug", e.target.value)} placeholder="reportage" />
                  </Field>
                  <Field label="Description">
                    <textarea className="field" rows={2} value={String(form.description ?? "")} onChange={(e) => set("description", e.target.value)} />
                  </Field>
                  <div className="form-2col">
                    <Field label="Icône (emoji)">
                      <input className="field" value={String(form.icon ?? "")} onChange={(e) => set("icon", e.target.value)} placeholder="📰" />
                    </Field>
                    <Field label="Couleur">
                      <input className="field" type="color" value={String(form.color ?? "#077EC0")} onChange={(e) => set("color", e.target.value)} />
                    </Field>
                  </div>
                  <Field label="Ordre d'affichage">
                    <input className="field" type="number" value={Number(form.sortOrder ?? 0)} onChange={(e) => set("sortOrder", Number(e.target.value))} />
                  </Field>
                </>
              )}

              {tab === "articles" && (
                <>
                  <Field label="Titre *">
                    <input className="field" value={String(form.title ?? "")} onChange={(e) => set("title", e.target.value)} />
                  </Field>
                  <Field label="Sous-titre / chapeau">
                    <textarea className="field" rows={2} value={String(form.subtitle ?? "")} onChange={(e) => set("subtitle", e.target.value)} />
                  </Field>
                  <div className="form-2col">
                    <Field label="Rubrique">
                      <select className="field" value={String(form.rubric ?? "Sahara & Sahel")} onChange={(e) => set("rubric", e.target.value)}>
                        {RUBRICS.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Type d'article">
                      <select className="field" value={String(form.typeId ?? "")} onChange={(e) => set("typeId", e.target.value)}>
                        <option value="">— Aucun —</option>
                        {types.map((t) => (
                          <option key={String(t.id)} value={String(t.id)}>
                            {String(t.icon)} {String(t.name)}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <div className="form-2col">
                    <Field label="Auteur">
                      <input className="field" value={String(form.author ?? "")} onChange={(e) => set("author", e.target.value)} />
                    </Field>
                    <Field label="Lieu">
                      <input className="field" value={String(form.location ?? "")} onChange={(e) => set("location", e.target.value)} />
                    </Field>
                  </div>
                  <div className="form-2col">
                    <Field label="Date d'affichage">
                      <input className="field" value={String(form.publishedAt ?? "")} onChange={(e) => set("publishedAt", e.target.value)} placeholder="Il y a 2 heures" />
                    </Field>
                    <Field label="Temps de lecture">
                      <input className="field" value={String(form.readTime ?? "")} onChange={(e) => set("readTime", e.target.value)} placeholder="5 min de lecture" />
                    </Field>
                  </div>
                  <Field label="URL de l'image">
                    <input className="field" value={String(form.image ?? "")} onChange={(e) => set("image", e.target.value)} placeholder="https://…" />
                  </Field>
                  <Field label="Légende de l'image">
                    <input className="field" value={String(form.imageCaption ?? "")} onChange={(e) => set("imageCaption", e.target.value)} />
                  </Field>
                  <Field label="Corps de l'article (un paragraphe par ligne)">
                    <textarea className="field" rows={5} value={Array.isArray(form.content) ? (form.content as string[]).join("\n") : String(form.content ?? "")} onChange={(e) => set("content", e.target.value)} />
                  </Field>
                  <Field label="Étiquettes (séparées par des virgules)">
                    <input className="field" value={Array.isArray(form.tags) ? (form.tags as string[]).join(", ") : String(form.tags ?? "")} onChange={(e) => set("tags", e.target.value)} />
                  </Field>
                  <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 700 }}>
                    <input type="checkbox" checked={Boolean(form.featured)} onChange={(e) => set("featured", e.target.checked)} />
                    Article à la une
                  </label>
                </>
              )}

              {tab === "broadcasts" && (
                <>
                  <Field label="Titre *">
                    <input className="field" value={String(form.title ?? "")} onChange={(e) => set("title", e.target.value)} />
                  </Field>
                  <div className="form-2col">
                    <Field label="Nom de l'émission">
                      <input className="field" value={String(form.showName ?? "")} onChange={(e) => set("showName", e.target.value)} />
                    </Field>
                    <Field label="Durée">
                      <input className="field" value={String(form.duration ?? "")} onChange={(e) => set("duration", e.target.value)} placeholder="52:18 ou EN DIRECT" />
                    </Field>
                  </div>
                  <div className="form-2col">
                    <Field label="Présentateur">
                      <input className="field" value={String(form.presenter ?? "")} onChange={(e) => set("presenter", e.target.value)} />
                    </Field>
                    <Field label="Rubrique">
                      <select className="field" value={String(form.rubric ?? "Sahara & Sahel")} onChange={(e) => set("rubric", e.target.value)}>
                        {RUBRICS.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <Field label="URL de la miniature">
                    <input className="field" value={String(form.thumbnail ?? "")} onChange={(e) => set("thumbnail", e.target.value)} placeholder="https://…" />
                  </Field>
                  <Field label="Résumé">
                    <textarea className="field" rows={3} value={String(form.summary ?? "")} onChange={(e) => set("summary", e.target.value)} />
                  </Field>
                  <Field label="Points clés (un par ligne)">
                    <textarea className="field" rows={3} value={Array.isArray(form.keyPoints) ? (form.keyPoints as string[]).join("\n") : String(form.keyPoints ?? "")} onChange={(e) => set("keyPoints", e.target.value)} />
                  </Field>
                  <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 700 }}>
                    <input type="checkbox" checked={Boolean(form.isLive)} onChange={(e) => set("isLive", e.target.checked)} />
                    Diffusion en direct
                  </label>
                </>
              )}

              {tab === "ticker" && (
                <>
                  <Field label="Badge (heure • rubrique)">
                    <input className="field" value={String(form.badge ?? "")} onChange={(e) => set("badge", e.target.value)} placeholder="19:45 • ÉDUCATION" />
                  </Field>
                  <Field label="Texte du flash *">
                    <textarea className="field" rows={3} value={String(form.text ?? "")} onChange={(e) => set("text", e.target.value)} />
                  </Field>
                  <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 700 }}>
                    <input type="checkbox" checked={Boolean(form.urgent)} onChange={(e) => set("urgent", e.target.checked)} />
                    Urgent (badge rouge)
                  </label>
                </>
              )}

              {tab === "schedule" && (
                <>
                  <Field label="Horaire">
                    <input className="field" value={String(form.timeLabel ?? "")} onChange={(e) => set("timeLabel", e.target.value)} placeholder="🕒 20:00" />
                  </Field>
                  <Field label="Titre du programme *">
                    <input className="field" value={String(form.title ?? "")} onChange={(e) => set("title", e.target.value)} />
                  </Field>
                  <Field label="Description">
                    <input className="field" value={String(form.description ?? "")} onChange={(e) => set("description", e.target.value)} />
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
                        : tab === "articles"
                          ? `${String(row.rubric)} • ${String(row.publishedAt)} • ${Number(row.views ?? 0)} lectures`
                          : tab === "broadcasts"
                            ? `${String(row.showName)} • ${String(row.duration)}`
                            : tab === "ticker"
                              ? `${String(row.badge)}${row.urgent ? " • URGENT" : ""}`
                              : `${String(row.timeLabel)} • ${String(row.description ?? "")}`}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button type="button" className="btn-light" style={{ padding: "7px 12px", fontSize: 12 }} onClick={() => startEdit(row)}>
                      Modifier
                    </button>
                    <button type="button" className="btn-navy" style={{ padding: "7px 12px", fontSize: 12 }} onClick={() => void remove(row)}>
                      Supprimer
                    </button>
                  </div>
                </div>
              ))}
              {rows.length === 0 && <p style={{ fontSize: 13, color: "#64748B" }}>Aucun élément.</p>}
            </div>
          </div>
        </div>
      )}

      {!loading && tab === "admins" && isOwner && (
        <div style={{ display: "grid", gap: 18 }}>
          <div className="form-card">
            <h3 style={{ fontSize: 16, fontWeight: 800 }}>👑 Ajouter un administrateur</h3>
            <p style={{ fontSize: 13, color: "#475569", marginTop: 6 }}>
              Seul le propriétaire peut créer des comptes administrateurs. La personne pourra ensuite
              se connecter avec son e-mail et son mot de passe.
            </p>
            <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
              <Field label="Adresse e-mail *">
                <input className="field" type="email" value={String(form.email ?? "")} onChange={(e) => set("email", e.target.value)} placeholder="prenom.nom@exemple.com" />
              </Field>
              <Field label="Mot de passe * (8 caractères minimum)">
                <input className="field" type="text" value={String(form.password ?? "")} onChange={(e) => set("password", e.target.value)} placeholder="Mot de passe de l'administrateur" />
              </Field>
              <Field label="Rôle">
                <select className="field" value={String(form.role ?? "admin")} onChange={(e) => set("role", e.target.value)}>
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
                  style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", border: "1px solid #E2E8F0", borderRadius: 12, padding: "10px 12px", background: "#F8FAFC" }}
                >
                  <span style={{ fontSize: 13, fontWeight: 700 }}>
                    {String(row.email)}{" "}
                    <span style={{ color: "#077EC0", fontWeight: 800 }}>
                      {String(row.role) === "owner" ? "👑 Propriétaire" : "Administrateur"}
                    </span>
                    {Number(row.id) === admin.id && <span style={{ color: "#64748B" }}> (vous)</span>}
                  </span>
                  {Number(row.id) !== admin.id && (
                    <button type="button" className="btn-navy" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => void removeAdmin(row)}>
                      Supprimer
                    </button>
                  )}
                </div>
              ))}
              {rows.length === 0 && <p style={{ fontSize: 13, color: "#64748B" }}>Aucun compte.</p>}
            </div>
          </div>
        </div>
      )}

      {!loading && tab === "tips" && (
        <div className="form-card">
          <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>Témoignages citoyens ({rows.length})</h3>
          <div style={{ display: "grid", gap: 8 }}>
            {rows.map((row) => (
              <div key={String(row.id)} style={{ border: "1px solid #E2E8F0", borderRadius: 12, padding: 12, background: "#F8FAFC" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 13 }}>{String(row.name || "Anonyme")} — {String(row.location || "—")}</strong>
                  <span style={{ fontSize: 11, fontWeight: 800, color: "#077EC0" }}>{String(row.status)}</span>
                </div>
                <p style={{ fontSize: 13, color: "#334155", marginTop: 6 }}>{String(row.message)}</p>
                <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                  <button type="button" className="btn-light" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => void patchTip(row, "traité")}>
                    Marquer traité
                  </button>
                  <button type="button" className="btn-light" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => void patchTip(row, "en cours")}>
                    En cours
                  </button>
                  <button type="button" className="btn-navy" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => void removeTipOrSubscriber(row)}>
                    Supprimer
                  </button>
                </div>
              </div>
            ))}
            {rows.length === 0 && <p style={{ fontSize: 13, color: "#64748B" }}>Aucun témoignage reçu.</p>}
          </div>
        </div>
      )}

      {!loading && tab === "subscribers" && (
        <div className="form-card">
          <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>Abonnés à la lettre quotidienne ({rows.length})</h3>
          <div style={{ display: "grid", gap: 8 }}>
            {rows.map((row) => (
              <div
                key={String(row.id)}
                style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", border: "1px solid #E2E8F0", borderRadius: 12, padding: "10px 12px", background: "#F8FAFC" }}
              >
                <span style={{ fontSize: 13, fontWeight: 700 }}>
                  {String(row.email)} <span style={{ color: "#64748B", fontWeight: 600 }}>({String(row.locale)})</span>
                </span>
                <button type="button" className="btn-navy" style={{ padding: "6px 10px", fontSize: 12 }} onClick={() => void removeTipOrSubscriber(row)}>
                  Retirer
                </button>
              </div>
            ))}
            {rows.length === 0 && <p style={{ fontSize: 13, color: "#64748B" }}>Aucun abonné pour le moment.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
