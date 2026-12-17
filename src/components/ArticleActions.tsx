"use client";

import { useCallback, useEffect, useState } from "react";

const DEVICE_KEY_STORAGE = "zeini_device_key";
const BOOKMARKS_STORAGE = "zeini_favs";

type Props = { articleId: string; title: string; body: string };

export default function ArticleActions({ articleId, title, body }: Props) {
  const [saved, setSaved] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let local: string[] = [];
    try {
      const raw = window.localStorage.getItem(BOOKMARKS_STORAGE);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) local = parsed.filter((item) => typeof item === "string");
    } catch {
      local = [];
    }
    setSaved(local.includes(articleId));
  }, [articleId]);

  const toggleBookmark = useCallback(() => {
    let list: string[] = [];
    try {
      const raw = window.localStorage.getItem(BOOKMARKS_STORAGE);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) list = parsed.filter((item) => typeof item === "string");
    } catch {
      list = [];
    }
    const nextSaved = !list.includes(articleId);
    const next = nextSaved ? [...list, articleId] : list.filter((id) => id !== articleId);
    try {
      window.localStorage.setItem(BOOKMARKS_STORAGE, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    setSaved(nextSaved);
    setToast(nextSaved ? "Article enregistré dans vos favoris." : "Article retiré des favoris.");

    const deviceKey = window.localStorage.getItem(DEVICE_KEY_STORAGE) || "";
    if (deviceKey) {
      void fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceKey, articleId, saved: nextSaved }),
      }).catch(() => undefined);
    }
  }, [articleId]);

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

  return (
    <>
      <div className="modal-actions">
        <button type="button" className={saved ? "btn-navy" : "btn-light"} onClick={toggleBookmark}>
          {saved ? "★ Dans vos favoris" : "☆ Ajouter aux favoris"}
        </button>
        <button type="button" className="btn-light" onClick={speak}>
          {speaking ? "⏹ Arrêter la lecture" : "🔊 Écouter l’article"}
        </button>
        <button type="button" className="btn-light" onClick={() => void share()}>
          🔗 Partager
        </button>
      </div>
      <div className={`toast${toast ? " show" : ""}`} role="status" aria-live="polite">
        {toast ? `✓ ${toast}` : ""}
      </div>
    </>
  );
}
