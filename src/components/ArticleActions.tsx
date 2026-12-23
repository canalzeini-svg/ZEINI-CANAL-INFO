"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

const DEVICE_KEY_STORAGE = "zeini_device_key";
const BOOKMARKS_STORAGE = "zeini_favs";
const BOOKMARKS_EVENT = "zeini-bookmarks-change";

type Props = { articleId: string; title: string; body: string };
type CommentRow = {
  id: number;
  authorName: string;
  content: string;
  createdAt?: string | number;
};

function readBookmarks(): string[] {
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_STORAGE);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function subscribeBookmarks(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(BOOKMARKS_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(BOOKMARKS_EVENT, onStoreChange);
  };
}

function getDeviceKey(): string {
  try {
    let key = window.localStorage.getItem(DEVICE_KEY_STORAGE) || "";
    if (!key) {
      key = `dev-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      window.localStorage.setItem(DEVICE_KEY_STORAGE, key);
    }
    return key;
  } catch {
    return `dev-${Math.random().toString(36).slice(2)}`;
  }
}

export default function ArticleActions({ articleId, title, body }: Props) {
  const saved = useSyncExternalStore(
    subscribeBookmarks,
    () => readBookmarks().includes(articleId),
    () => false,
  );
  const [speaking, setSpeaking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [authorName, setAuthorName] = useState("");
  const [commentText, setCommentText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [likesTotal, setLikesTotal] = useState<number | null>(null);
  const [liked, setLiked] = useState(false);
  const [liking, setLiking] = useState(false);
  const [viewsTotal, setViewsTotal] = useState<number | null>(null);
  const copyValue = useSyncExternalStore(
    () => () => {},
    () => `${window.location.origin}/article/${articleId}`,
    () => `/article/${articleId}`,
  );

  useEffect(() => {
    let cancelled = false;
    const deviceKey = getDeviceKey();
    fetch(`/api/likes?articleId=${encodeURIComponent(articleId)}&deviceKey=${encodeURIComponent(deviceKey)}`)
      .then((r) => r.json())
      .then((data: { total?: number; liked?: boolean }) => {
        if (!cancelled) {
          setLikesTotal(Number(data.total ?? 0));
          setLiked(Boolean(data.liked));
        }
      })
      .catch(() => undefined);
    fetch(`/api/articles/${encodeURIComponent(articleId)}/views`)
      .then((r) => r.json())
      .then((data: { views?: number }) => {
        if (!cancelled && typeof data.views === "number") setViewsTotal(data.views);
      })
      .catch(() => undefined);
    fetch(`/api/comments?articleId=${encodeURIComponent(articleId)}`)
      .then((r) => r.json())
      .then((data: { comments?: CommentRow[] }) => {
        if (!cancelled && Array.isArray(data.comments)) {
          setComments(data.comments);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [articleId]);



  const toggleBookmark = useCallback(() => {
    const list = readBookmarks();
    const nextSaved = !list.includes(articleId);
    const next = nextSaved ? [...list, articleId] : list.filter((id) => id !== articleId);
    try {
      window.localStorage.setItem(BOOKMARKS_STORAGE, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event(BOOKMARKS_EVENT));
    setToast(nextSaved ? "Article enregistré dans vos favoris." : "Article retiré des favoris.");

    const deviceKey = getDeviceKey();
    void fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceKey, articleId, saved: nextSaved }),
    }).catch(() => undefined);
  }, [articleId]);

  const toggleLike = useCallback(async () => {
    if (liking) return;
    setLiking(true);
    const deviceKey = getDeviceKey();
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikesTotal((prev) => (prev == null ? prev : Math.max(0, prev + (nextLiked ? 1 : -1))));
    try {
      const res = await fetch("/api/likes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleId, deviceKey, saved: nextLiked }),
      });
      const data = (await res.json().catch(() => null)) as { total?: number; liked?: boolean } | null;
      if (res.ok && data) {
        setLikesTotal(Number(data.total ?? 0));
        setLiked(Boolean(data.liked));
      }
    } catch {
      /* keep optimistic state */
    } finally {
      setLiking(false);
    }
  }, [articleId, liked, liking]);

  const speak = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(`${title}. ${body}`);
    utterance.lang = "fr-FR";
    utterance.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  }, [body, title]);

  const share = useCallback(() => {
    const url = typeof window === "undefined" ? "" : window.location.href;
    if (typeof navigator !== "undefined" && navigator.share) {
      void navigator.share({ title, url }).catch(() => undefined);
      return;
    }
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(url).then(() => setToast("Lien de l’article copié !"));
    }
  }, [title]);

  const copyLink = useCallback(() => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(copyValue).then(() => setToast("Lien de l’article copié !"));
    }
  }, [copyValue]);

  async function submitComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!commentText.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          articleId,
          authorName: authorName.trim() || "Lecteur",
          content: commentText.trim(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        comment?: CommentRow;
      } | null;
      if (res.ok && data?.ok && data.comment) {
        setComments((prev) => [data.comment!, ...prev]);
        setCommentText("");
        setToast("Votre commentaire a été publié.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="modal-actions">
        <button
          type="button"
          className={liked ? "btn-navy" : "btn-light"}
          onClick={() => void toggleLike()}
          disabled={liking}
        >
          {liked ? "❤️ J’aime" : "🤍 J’aime"}
          {likesTotal != null ? ` (${likesTotal})` : ""}
        </button>
        <button type="button" className="btn-light" onClick={share}>
          🔗 Partager l’article
        </button>
        <button type="button" className={saved ? "btn-navy" : "btn-light"} onClick={toggleBookmark}>
          {saved ? "★ Dans vos favoris" : "☆ Ajouter aux favoris"}
        </button>
        <button type="button" className="btn-light" onClick={speak}>
          {speaking ? "⏹ Arrêter la lecture" : "🔊 Écouter l’article"}
        </button>
      </div>

      {/* Place pour copier le lien direct de l'article */}
      <div
        style={{
          marginTop: 14,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 8,
          padding: "10px 12px",
          borderRadius: 12,
          background: "#F1F5F9",
          border: "1px solid #E2E8F0",
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 800, color: "#062A4E", flexShrink: 0 }}>
          🔗 Lien direct de l’article :
        </span>
        <input
          className="field"
          readOnly
          value={copyValue}
          onFocus={(event) => event.currentTarget.select()}
          style={{ flex: 1, minWidth: 220, marginBottom: 0, background: "#FFFFFF" }}
        />
        <button type="button" className="btn-navy" style={{ padding: "8px 14px", fontSize: 12 }} onClick={copyLink}>
          Copier
        </button>
        {viewsTotal != null && (
          <span style={{ fontSize: 12, fontWeight: 700, color: "#64748B" }}>
            👁 {viewsTotal} vue{viewsTotal > 1 ? "s" : ""}
          </span>
        )}
      </div>

      {/* Espace commentaires des lecteurs */}
      <section
        style={{
          marginTop: 24,
          padding: 18,
          borderRadius: 16,
          background: "#FFFFFF",
          border: "1px solid #E2E8F0",
        }}
      >
        <h3 style={{ fontSize: 16, fontWeight: 800, color: "#062A4E", marginBottom: 10 }}>
          💬 Commentaires des lecteurs ({comments.length})
        </h3>
        <form onSubmit={(e) => void submitComment(e)} style={{ display: "grid", gap: 8 }}>
          <input
            className="field"
            style={{ marginBottom: 0 }}
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="Votre nom ou pseudonyme"
          />
          <textarea
            className="field"
            style={{ marginBottom: 0 }}
            rows={2}
            required
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Écrire un commentaire respectueux sur cet article…"
          />
          <div>
            <button type="submit" className="btn-navy" style={{ padding: "9px 16px", fontSize: 12 }} disabled={submitting}>
              {submitting ? "Publication…" : "Publier le commentaire"}
            </button>
          </div>
        </form>

        {comments.length > 0 && (
          <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
            {comments.map((c) => (
              <div
                key={c.id}
                style={{
                  padding: "10px 12px",
                  borderRadius: 12,
                  background: "#F8FAFC",
                  border: "1px solid #E2E8F0",
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 800, color: "#062A4E" }}>
                  {c.authorName}
                </div>
                <p style={{ fontSize: 13, color: "#334155", marginTop: 3 }}>{c.content}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className={`toast${toast ? " show" : ""}`} role="status" aria-live="polite">
        {toast ? `✓ ${toast}` : ""}
      </div>
    </>
  );
}
