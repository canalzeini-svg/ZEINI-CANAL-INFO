"use client";

import { useRef, useState } from "react";
import { CHUNK_RAW_BYTES } from "@/lib/media-embed";

type Kind = "article" | "proposition" | "correspondance";

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

/**
 * Espace de rédaction public : les articles proposés arrivent dans
 * /admin > Articles à valider ; les propositions et correspondances dans
 * leurs pages respectives.
 */
export default function RedactionForm({
  contactEmail,
  contactPhone,
  contactPhoneTel,
}: {
  contactEmail: string;
  contactPhone: string;
  contactPhoneTel: string;
}) {
  const [kind, setKind] = useState<Kind>("article");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [content, setContent] = useState("");
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [contact, setContact] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "ok" | "err">("idle");
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);

  async function uploadPhoto(file: File): Promise<string> {
    const total = file.size;
    const chunkCount = Math.max(1, Math.ceil(total / CHUNK_RAW_BYTES));
    const headers = { "Content-Type": "application/json" };
    const init = await fetch("/api/redaction", {
      method: "POST",
      headers,
      body: JSON.stringify({ action: "init", fileName: file.name, mimeType: file.type, byteSize: total, chunkCount }),
    });
    const initData = (await init.json().catch(() => null)) as { ok?: boolean; error?: string; id?: string; url?: string } | null;
    if (!init.ok || !initData?.ok || !initData.id || !initData.url) {
      throw new Error(initData?.error ?? "Envoi de la photo impossible.");
    }
    for (let i = 0; i < chunkCount; i += 1) {
      const start = i * CHUNK_RAW_BYTES;
      const slice = await file.slice(start, Math.min(total, start + CHUNK_RAW_BYTES)).arrayBuffer();
      const res = await fetch("/api/redaction", {
        method: "PUT",
        headers,
        body: JSON.stringify({ mediaId: initData.id, chunkIndex: i, dataB64: toBase64(slice) }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) throw new Error(data?.error ?? "Envoi de la photo interrompu.");
      setProgress(Math.round(((i + 1) / chunkCount) * 100));
    }
    return initData.url;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setMessage("");
    setProgress(null);
    try {
      let endpoint = "/api/tips";
      let body: Record<string, unknown>;
      if (kind === "article") {
        if (!photoFile) throw new Error("La photo de l'article est obligatoire (4 Mo maximum).");
        setProgress(1);
        const image = await uploadPhoto(photoFile);
        endpoint = "/api/redaction";
        body = { action: "submit", title, subtitle, content, image, name, location, contact };
      } else if (kind === "correspondance") {
        endpoint = "/api/correspondences";
        body = { senderName: name, senderEmail: contact, subject: title || location || "Correspondance rédaction", message: content };
      } else {
        body = { name, location: location || title, message: content };
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => null)) as { ok?: boolean; error?: string; message?: string } | null;
      if (!response.ok || !data?.ok) throw new Error(data?.error ?? "Envoi impossible pour le moment.");
      setStatus("ok");
      setMessage(data.message ?? "Votre envoi a bien été transmis à la rédaction.");
      setTitle("");
      setSubtitle("");
      setContent("");
      setPhotoFile(null);
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      setStatus("err");
      setMessage(err instanceof Error ? err.message : "Envoi impossible.");
    } finally {
      setProgress(null);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)}>
      <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155" }}>
        Que souhaitez-vous transmettre à la rédaction ?
        <select className="field" style={{ marginTop: 5 }} value={kind} onChange={(event) => setKind(event.target.value as Kind)}>
          <option value="article">📰 Proposer un article complet (photo + chapeau + détails) — à valider</option>
          <option value="proposition">📩 Proposition privée / Témoignage citoyen</option>
          <option value="correspondance">✉️ Correspondance officielle à la rédaction</option>
        </select>
      </label>

      {kind === "article" && (
        <>
          <input className="field" type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre de l'article *" required />
          <textarea className="field" rows={2} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Chapeau / résumé d'accroche de l'article *" required />
        </>
      )}
      {kind === "correspondance" && (
        <input className="field" type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Objet de votre correspondance" />
      )}

      <textarea
        className="field"
        rows={4}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={kind === "article" ? "Détails écrits de l'article (un paragraphe par ligne) *" : "Décrivez votre information, proposition ou correspondance… *"}
        required
      />

      {kind === "article" && (
        <div style={{ marginBottom: 10 }}>
          <input ref={fileRef} type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.avif,.gif,.svg,.bmp" style={{ display: "none" }} onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)} />
          <button type="button" className="btn-light" onClick={() => fileRef.current?.click()}>
            📷 {photoFile ? `Photo sélectionnée : ${photoFile.name}` : "Joindre la photo de l'article *"}
          </button>
          {progress !== null && (
            <span style={{ fontSize: 12, fontWeight: 700, color: "#077EC0", marginLeft: 10 }}>Envoi de la photo {progress}%…</span>
          )}
        </div>
      )}

      <div className="form-2col">
        <input className="field" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Votre nom ou pseudonyme" />
        <input className="field" type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Ville / Région" />
      </div>
      <input className="field" type="text" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Votre e-mail ou téléphone (pour vous recontacter)" />

      <button type="submit" className="btn-navy" disabled={status === "sending"}>
        {status === "sending" ? "Transmission à la rédaction…" : kind === "article" ? "📰 Envoyer l'article à valider" : "✉ Envoyer à ZEINI CANAL INFO"}
      </button>
      {status === "ok" && <p className="form-status ok">✓ {message}</p>}
      {status === "err" && <p className="form-status err">⚠ {message}</p>}

      <p className="form-hint">
        Les articles proposés sont reçus dans l&apos;espace admin « Articles à valider » et publiés
        après vérification. Vous pouvez aussi nous écrire à{" "}
        <a href={`mailto:${contactEmail}`} style={{ color: "#077EC0", fontWeight: 800 }}>{contactEmail}</a>{" "}
        ou appeler le{" "}
        <a href={`tel:${contactPhoneTel}`} style={{ color: "#077EC0", fontWeight: 800 }}>{contactPhone}</a>.
      </p>
    </form>
  );
}
