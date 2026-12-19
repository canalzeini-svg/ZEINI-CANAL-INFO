"use client";

import { useCallback, useState, useSyncExternalStore } from "react";

const DEVICE_KEY_STORAGE = "zeini_device_key";
const BOOKMARKS_STORAGE = "zeini_favs";
const BOOKMARKS_EVENT = "zeini-bookmarks-change";

type Props = { articleId: string; title: string; body: string };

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

export default function ArticleActions({ articleId, title, body }: Props) {
  const saved = useSyncExternalStore(
    subscribeBookmarks,
    () => readBookmarks().includes(articleId),
    () => false,
  );
  const [speaking, setSpeaking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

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
