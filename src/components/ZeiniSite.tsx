"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AudioEmbedPlayer, VideoEmbedPlayer } from "@/components/MediaEmbed";
import { SocialIcon, SOCIAL_NETWORKS } from "@/components/SocialIcons";
import RedactionForm from "@/components/RedactionForm";
import ZeiniLogo from "@/components/ZeiniLogo";
import {
  RUBRICS,
  type ArticleRow,
  type ArticleTypeRow,
  type AudioRow,
  type BroadcastRow,
  type ScheduleRow,
  type SiteData,
} from "@/lib/site-types";

const CONTACT_EMAIL = "zeinimotargui@gmail.com";
const CONTACT_PHONE = "+213 665 94 70 23";
const CONTACT_PHONE_TEL = "+213665947023";

const DEVICE_KEY_STORAGE = "zeini_device_key";
const BOOKMARKS_STORAGE = "zeini_favs";

type Lang = "FR" | "TMQ" | "AR";
type SubmitState = { status: "idle" | "sending" | "ok" | "err"; message?: string };

const FALLBACK_DATE = "Édition Quotidienne en Continu";
const subscribeNoop = () => () => {};

function getFormattedFrenchDate(): string {
  try {
    const formatted = new Intl.DateTimeFormat("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date());
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  } catch {
    return FALLBACK_DATE;
  }
}

function formatNumber(value: number) {
  try {
    return new Intl.NumberFormat("fr-FR").format(value);
  } catch {
    return String(value);
  }
}

export default function ZeiniSite({
  articles,
  broadcasts,
  audios = [],
  ticker,
  schedule,
  types = [],
  listeners: initialListeners,
  subscriberCount: initialSubscribers,
  radioOnAir = true,
  socialLinks = {},
  radioConfig = {},
}: SiteData) {
  const typeById = useMemo(() => {
    const map = new Map<number, ArticleTypeRow>();
    types.forEach((type) => map.set(type.id, type));
    return map;
  }, [types]);
  const rubricColor = useCallback((rubric: string) => {
    const r = (rubric || "").toLowerCase();
    if (r.includes("une") || r.includes("flash")) return "#DC2626";
    if (r.includes("locale") || r.includes("local")) return "#059669";
    if (r.includes("régionale") || r.includes("regionale")) return "#2563EB";
    if (r.includes("nationale")) return "#7C3AED";
    if (r.includes("internationale")) return "#DC2626";
    if (r.includes("société") || r.includes("societe") || r.includes("social")) return "#059669";
    if (r.includes("politique")) return "#7C3AED";
    if (r.includes("économie") || r.includes("economie") || r.includes("eau")) return "#0D9488";
    if (r.includes("éducation") || r.includes("education")) return "#2563EB";
    if (r.includes("culture") || r.includes("tifinagh")) return "#DB2777";
    if (r.includes("sécurité") || r.includes("securite")) return "#B91C1C";
    if (r.includes("environnement") || r.includes("développement") || r.includes("developpement")) return "#65A30D";
    return "#062A4E";
  }, []);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [radioOn, setRadioOn] = useState(radioOnAir);
  const [listeners, setListeners] = useState(initialListeners);
  const [subscriberCount, setSubscriberCount] = useState(initialSubscribers);
  const [typeFilter, setTypeFilter] = useState<number | null>(null);
  const [lang, setLang] = useState<Lang>("FR");
  const publicDir = useSyncExternalStore(
    () => () => {},
    () => (lang === "AR" ? "rtl" : "ltr"),
    () => "ltr",
  );
  const [rubric, setRubric] = useState("Tout");
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [query, setQuery] = useState("");
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<string>(broadcasts[0]?.id ?? "v-live");
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const today = useSyncExternalStore(subscribeNoop, getFormattedFrenchDate, () => FALLBACK_DATE);
  const [tipState, setTipState] = useState<SubmitState>({ status: "idle" });
  const [newsState, setNewsState] = useState<SubmitState>({ status: "idle" });
  const [speaking, setSpeaking] = useState(false);

  const deviceKeyRef = useRef("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const radioAudioRef = useRef<HTMLAudioElement | null>(null);
  const liveRadioTrack: AudioRow | undefined = useMemo(
    () => audios.find((a) => a.isRadioLive) ?? audios[0],
    [audios],
  );
  const effectiveRadioStreamUrl = radioConfig.streamUrl?.trim() || liveRadioTrack?.audioUrl || "";

  const showToast = useCallback((text: string) => {
    setToast({ text, key: Date.now() });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let key = "";
    try {
      key = window.localStorage.getItem(DEVICE_KEY_STORAGE) || "";
      if (!key) {
        key = `dev-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
        window.localStorage.setItem(DEVICE_KEY_STORAGE, key);
      }
    } catch {
      key = `dev-${Math.random().toString(36).slice(2)}`;
    }
    deviceKeyRef.current = key;

    let local: string[] = [];
    try {
      const raw = window.localStorage.getItem(BOOKMARKS_STORAGE);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) local = parsed.filter((item) => typeof item === "string");
    } catch {
      local = [];
    }

    fetch(`/api/bookmarks?deviceKey=${encodeURIComponent(key)}`)
      .then((response) => response.json())
      .then((data: { articleIds?: string[] }) => {
        if (cancelled) return;
        const remote = Array.isArray(data.articleIds) ? data.articleIds : [];
        setBookmarks((prev) => Array.from(new Set([...prev, ...local, ...remote])));
      })
      .catch(() => {
        if (!cancelled && local.length > 0) {
          setBookmarks((prev) => Array.from(new Set([...prev, ...local])));
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);


  useEffect(() => {
    const interval = setInterval(() => {
      fetch("/api/radio")
        .then((response) => response.json())
        .then((data: { listeners?: number }) => {
          if (typeof data.listeners === "number") setListeners(data.listeners);
        })
        .catch(() => undefined);
    }, 20000);
    return () => clearInterval(interval);
  }, []);

  const playChime = useCallback(() => {
    if (muted) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      [523.25, 659.25, 783.99].forEach((frequency, index) => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = ctx.currentTime + index * 0.11;
        oscillator.frequency.setValueAtTime(frequency, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.04, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);
        oscillator.connect(gain);
        gain.connect(ctx.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.38);
      });
      setTimeout(() => {
        void ctx.close().catch(() => undefined);
      }, 900);
    } catch {
      /* audio not available */
    }
  }, [muted]);

  const currentVideo: BroadcastRow | undefined =
    broadcasts.find((item) => item.id === selectedVideo) ?? broadcasts[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((article) => {
      if (onlyFavs && !bookmarks.includes(article.id)) return false;
      if (typeFilter !== null && article.typeId !== typeFilter) return false;
      if (rubric !== "Tout" && article.rubric !== rubric) return false;
      if (q) {
        const haystack = [article.title, article.subtitle, article.rubric, article.location, article.author]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [articles, bookmarks, onlyFavs, query, rubric, typeFilter]);

  const lead: ArticleRow | undefined = filtered[0];
  const rest = filtered.slice(1);
  const currentArticle: ArticleRow | null =
    articles.find((article) => article.id === currentId) ?? null;

  const go = useCallback((id: string) => {
    setDrawerOpen(false);
    const element = document.getElementById(id);
    if (element) element.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const togglePlay = useCallback(() => {
    setPlaying((prev) => {
      const next = !prev;
      if (next) playChime();
      return next;
    });
  }, [playChime]);

  const selectVideo = useCallback(
    (id: string) => {
      setSelectedVideo(id);
      setPlaying(true);
    },
    [],
  );

  const toggleRadio = useCallback(async () => {
    const next = !radioOn;
    setRadioOn(next);
    if (radioAudioRef.current && effectiveRadioStreamUrl) {
      if (next) {
        radioAudioRef.current.play().catch(() => playChime());
      } else {
        radioAudioRef.current.pause();
      }
    } else if (next) {
      playChime();
    }
    try {
      const response = await fetch("/api/radio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onAir: next }),
      });
      const data = (await response.json()) as { listeners?: number };
      if (typeof data.listeners === "number") setListeners(data.listeners);
    } catch {
      /* offline: keep local state */
    }
    showToast(next ? "Flux Radio ZEINI CANAL INFO activé." : "Flux Radio en pause.");
  }, [effectiveRadioStreamUrl, playChime, radioOn, showToast]);

  const toggleBookmark = useCallback(
    (id: string) => {
      setBookmarks((prev) => {
        const saved = prev.includes(id);
        const next = saved ? prev.filter((item) => item !== id) : [...prev, id];
        try {
          window.localStorage.setItem(BOOKMARKS_STORAGE, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        const deviceKey = deviceKeyRef.current;
        if (deviceKey) {
          void fetch("/api/bookmarks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ deviceKey, articleId: id, saved: !saved }),
          }).catch(() => undefined);
        }
        showToast(saved ? "Article retiré des favoris." : "Article enregistré dans vos favoris.");
        return next;
      });
    },
    [showToast],
  );

  const openArticle = useCallback(
    (id: string) => {
      setCurrentId(id);
      void fetch(`/api/articles/${encodeURIComponent(id)}/view`, { method: "POST" }).catch(
        () => undefined,
      );
    },
    [],
  );

  const closeArticle = useCallback(() => {
    setCurrentId(null);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const speak = useCallback(() => {
    if (!currentArticle) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      showToast("Synthèse vocale non supportée sur cet appareil.");
      return;
    }
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(
      `${currentArticle.title}. ${currentArticle.content.join(" ")}`,
    );
    utterance.lang = "fr-FR";
    utterance.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  }, [currentArticle, showToast]);

  const setRubricAndScroll = useCallback((next: string) => {
    setOnlyFavs(false);
    setRubric(next);
  }, []);

  const resetFilters = useCallback(() => {
    setOnlyFavs(false);
    setRubric("Tout");
    setQuery("");
    setTypeFilter(null);
  }, []);

  const submitTip = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      const channel = String(data.get("channel") ?? "proposition");
      setTipState({ status: "sending" });
      try {
        const endpoint = channel === "correspondance" ? "/api/correspondences" : "/api/tips";
        const bodyPayload =
          channel === "correspondance"
            ? {
                senderName: String(data.get("name") ?? ""),
                senderEmail: String(data.get("contact") ?? ""),
                subject: String(data.get("location") ?? "Correspondance rédaction"),
                message: String(data.get("message") ?? ""),
              }
            : {
                name: String(data.get("name") ?? ""),
                location: String(data.get("location") ?? ""),
                message: String(data.get("message") ?? ""),
              };

        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bodyPayload),
        });
        const payload = (await response.json()) as { ok?: boolean; message?: string; error?: string };
        if (!response.ok || !payload.ok) {
          setTipState({ status: "err", message: payload.error ?? "Envoi impossible pour le moment." });
          return;
        }
        form.reset();
        setTipState({ status: "ok", message: payload.message ?? "Merci pour votre contribution." });
        showToast("Votre témoignage a bien été transmis à ZEINI CANAL INFO.");
      } catch {
        setTipState({ status: "err", message: "Réseau indisponible, réessayez dans un instant." });
      }
    },
    [showToast],
  );

  const submitNewsletter = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      setNewsState({ status: "sending" });
      try {
        const response = await fetch("/api/newsletter", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: String(data.get("email") ?? ""), locale: lang }),
        });
        const payload = (await response.json()) as {
          ok?: boolean;
          message?: string;
          error?: string;
          subscriberCount?: number;
        };
        if (!response.ok || !payload.ok) {
          setNewsState({ status: "err", message: payload.error ?? "Inscription impossible." });
          return;
        }
        form.reset();
        setNewsState({ status: "ok", message: payload.message ?? "Inscription confirmée." });
        if (typeof payload.subscriberCount === "number") setSubscriberCount(payload.subscriberCount);
        showToast("Inscription confirmée au bulletin quotidien de ZEINI CANAL INFO !");
      } catch {
        setNewsState({ status: "err", message: "Réseau indisponible, réessayez dans un instant." });
      }
    },
    [lang, showToast],
  );

  const downloadSvg = useCallback(() => {
    const svg = document.getElementById("officialLogoSvg");
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGElement;
    clone.setAttribute("width", "1080");
    clone.setAttribute("height", "1080");
    const source = new XMLSerializer().serializeToString(clone);
    const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "ZEINI-CANAL-INFO-Logo-Original.svg";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast("Logo SVG original téléchargé.");
  }, [showToast]);

  const downloadPng = useCallback(() => {
    const svg = document.getElementById("officialLogoSvg");
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGElement;
    clone.setAttribute("width", "1080");
    clone.setAttribute("height", "1080");
    const source = new XMLSerializer().serializeToString(clone);
    const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1080;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.fillStyle = "#F5F5F5";
      context.fillRect(0, 0, 1080, 1080);
      context.drawImage(image, 0, 0, 1080, 1080);
      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = "ZEINI-CANAL-INFO-Logo-Original.png";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast("Logo PNG HD (1080×1080) téléchargé.");
    };
    image.src = url;
  }, [showToast]);

  const langBannerText =
    lang === "TMQ"
      ? "ⵣⴰⵉⵏⵉ ⵢⴷⴰⴶ ⴰⵏ ⵀⴰⵐⴰⵏ — ZEINI CANAL INFO : Diffusion bilingue Français & Tamasheq"
      : lang === "AR"
        ? "زيني قناة معلومات — لدي أمة تنتظرني | ZEINI CANAL INFO : Information & Dialogue"
        : "";

  const favCount = bookmarks.length;

  return (
    <>
      {/* Top Utility Bar */}
      <div className="top-bar">
        <div className="container top-bar-inner">
          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
            <span className="top-date">{today}</span>
            <span className="top-motto">
              | ⵣⴰⵉⵏⵉ ⵢⴷⴰⴶ ⴰⵏ ⵀⴰⵐⴰⵏ • « J’ai une nation qui m’attend »
            </span>
          </div>
          <div className="top-actions">
              {effectiveRadioStreamUrl ? (
                <audio
                  ref={radioAudioRef}
                  src={effectiveRadioStreamUrl}
                  preload="none"
                  muted={muted}
                />
              ) : null}
              <button
                type="button"
                className={`radio-pill${radioOn ? " active" : ""}`}
                onClick={() => void toggleRadio()}
                aria-pressed={radioOn}
              >
                📻 Radio · {formatNumber(listeners)}
              </button>
            <div className="lang-group">
              {(["FR", "TMQ", "AR"] as Lang[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`lang-btn${lang === code ? " active" : ""}`}
                  onClick={() => setLang(code)}
                >
                  {code === "FR" ? "FR" : code === "TMQ" ? "ⵣ TMQ" : "عربي"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Header */}
      <header className="site-header">
        <div className="container">
          <div className="header-row">
            <a
              href="#top"
              onClick={(event) => {
                event.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              title="ZEINI CANAL INFO"
            >
              <ZeiniLogo variant="header" gid="zeiniGradHeader" />
            </a>
            <nav className="desktop-nav">
              <button type="button" className="nav-btn" onClick={() => go("direct-une")}>
                À la Une
              </button>
              <button type="button" className="nav-btn" onClick={() => go("actualites")}>
                Actualités &amp; Dossiers
              </button>
              <button type="button" className="nav-btn" onClick={() => go("grille-tv")}>
                Grille TV
              </button>
              <button type="button" className="nav-btn" onClick={() => go("logo-officiel")}>
                Logo Officiel
              </button>
              <button type="button" className="nav-btn" onClick={() => go("redaction")}>
                Rédaction
              </button>
            </nav>
            <div className="header-controls">
              <div className="search-box">
                <input
                  type="text"
                  value={query}
                  placeholder="Rechercher un sujet…"
                  aria-label="Rechercher un sujet"
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              <button
                type="button"
                className={`fav-header-btn${onlyFavs ? " active" : ""}`}
                onClick={() => {
                  setOnlyFavs((prev) => !prev);
                  go("actualites");
                }}
              >
                ★ Favoris ({favCount})
              </button>
              <button type="button" className="live-cta" onClick={() => go("direct-une")}>
                <span className="pulse-dot" /> DIRECT
              </button>
              <button
                type="button"
                className="menu-toggle"
                aria-label="Menu"
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen((prev) => !prev)}
              >
                ☰
              </button>
            </div>
          </div>
          <div className={`mobile-drawer${drawerOpen ? " open" : ""}`}>
            <div className="mobile-search">
              <input
                type="text"
                value={query}
                placeholder="Rechercher dans les éditions…"
                aria-label="Rechercher dans les éditions"
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <div className="mobile-nav-grid">
              <button type="button" onClick={() => go("direct-une")}>
                À la Une &amp; Direct
              </button>
              <button type="button" onClick={() => go("actualites")}>
                Actualités &amp; Dossiers
              </button>
              <button type="button" onClick={() => go("grille-tv")}>
                Grille des Programmes
              </button>
              <button type="button" onClick={() => go("logo-officiel")}>
                Logo Original Officiel
              </button>
              <button type="button" onClick={() => go("redaction")}>
                Rédaction &amp; Alertes
              </button>
              <button
                type="button"
                onClick={() => {
                  setOnlyFavs((prev) => !prev);
                  go("actualites");
                }}
              >
                ★ Mes Favoris
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Types & genres des actualités */}
      <div className="types-bar">
        <div className="container types-bar-inner">
          <span className="types-bar-label">🏷️ TYPES</span>
          <div className="types-bar-list">
            <button
              type="button"
              className={`type-pill${typeFilter === null ? " active" : ""}`}
              onClick={() => {
                setTypeFilter(null);
                go("actualites");
              }}
            >
              Tous
            </button>
            {types.map((type) => (
              <button
                key={type.id}
                type="button"
                className={`type-pill${typeFilter === type.id ? " active" : ""}`}
                style={
                  typeFilter === type.id
                    ? { background: type.color, borderColor: type.color }
                    : { color: type.color }
                }
                onClick={() => {
                  setTypeFilter(typeFilter === type.id ? null : type.id);
                  go("actualites");
                }}
              >
                {type.icon} {type.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Multilingual Cultural Banner */}
      <div className={`lang-banner${lang !== "FR" ? " show" : ""}`}>
        <div className="container lang-banner-row">
          <span>{langBannerText}</span>
          <button type="button" className="link-btn" onClick={() => setLang("FR")}>
            FR
          </button>
        </div>
      </div>

      <a href="#actualites" className="skip-link">Aller directement aux articles</a>

      <main id="top" dir={publicDir}>
        {/* SECTION 1: DIRECT TV & FIL CONTINU */}
        <section id="direct-une" className="hero-section">
          <div className="container hero-grid">
            <div className="player-card">
              <div className="player-top">
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span className={`live-pill${currentVideo?.isLive ?? true ? "" : " replay"}`}>
                    <span className="pulse-dot" />{" "}
                    {currentVideo ? (currentVideo.isLive ? "EN DIRECT" : "REPLAY HD") : "ANTENNE OFFICIELLE"}
                  </span>
                  <span className="player-show">
                    {currentVideo?.showName ?? "ZEINI CANAL INFO • WEB TV 24/7"}
                  </span>
                </div>
                <span className="player-viewers">
                  {currentVideo?.isLive ?? true
                    ? `${formatNumber(listeners)} spectateurs`
                    : currentVideo?.viewers}
                </span>
              </div>

              {currentVideo?.videoUrl && playing ? (
                <div style={{ background: "#000000" }}>
                  <VideoEmbedPlayer
                    url={currentVideo.videoUrl}
                    title={currentVideo.title}
                    poster={currentVideo.thumbnail}
                    autoPlay
                    compact
                  />
                </div>
              ) : (
                <div className={`player-screen${playing ? " playing" : ""}`}>
                  {currentVideo?.thumbnail ? (
                    <img
                      className="main-thumb"
                      src={currentVideo.thumbnail}
                      alt={currentVideo.title}
                    />
                  ) : (
                    <div
                      style={{
                        width: "100%",
                        height: "100%",
                        display: "grid",
                        placeItems: "center",
                        padding: 24,
                        background: "linear-gradient(135deg, #041C35, #062A4E)",
                      }}
                    >
                      <div style={{ maxWidth: 260, borderRadius: 14, overflow: "hidden" }}>
                        <ZeiniLogo variant="square" gid="zeiniGradStandby" />
                      </div>
                    </div>
                  )}
                  <div className="player-vignette" />
                  <div className="tv-bug">
                    <ZeiniLogo variant="tvbug" gid="zeiniGradTvBug" />
                  </div>
                  <div className="canal-badge">📡 CANAL OFFICIEL</div>
                  <button
                    type="button"
                    className="play-overlay-btn"
                    onClick={togglePlay}
                    aria-label="Lecture / Pause"
                  >
                    <span className="play-circle">{playing ? "⏸" : "▶"}</span>
                  </button>
                  <div className="synthe-desktop">
                    <div className="synthe-kicker">
                      {currentVideo
                        ? `${currentVideo.rubric} • ${currentVideo.presenter}`
                        : "ZEINI CANAL INFO • J’ai une nation qui m’attend"}
                    </div>
                    <h2 className="synthe-title">
                      {currentVideo?.title ?? "Antenne officielle ZEINI CANAL INFO"}
                    </h2>
                  </div>
                  <div className="player-controls">
                    <button type="button" className="ctrl-btn" onClick={togglePlay}>
                      {playing ? "⏸" : "▶"}
                    </button>
                    <div className="scrubber" aria-hidden="true">
                      <div className="scrubber-fill" />
                    </div>
                    <span style={{ fontSize: 11, color: "#BAE6FD", fontWeight: 700 }}>
                      {currentVideo?.duration ?? "DIRECT"}
                    </span>
                    <button
                      type="button"
                      className="ctrl-btn"
                      aria-label={muted ? "Activer le son" : "Couper le son"}
                      onClick={() => setMuted((prev) => !prev)}
                    >
                      {muted ? "🔇" : "🔊"}
                    </button>
                    <button
                      type="button"
                      className="ctrl-btn"
                      aria-label="Copier le lien du direct"
                      onClick={() => {
                        if (typeof navigator !== "undefined" && navigator.clipboard) {
                          void navigator.clipboard
                            .writeText(window.location.href)
                            .then(() => showToast("Lien du direct ZEINI CANAL INFO copié !"))
                            .catch(() => showToast("Copie impossible sur ce navigateur."));
                        } else {
                          showToast("Lien du direct ZEINI CANAL INFO copié !");
                        }
                      }}
                    >
                      🔗
                    </button>
                  </div>
                </div>
              )}

              <div className="synthe-mobile">
                <div className="synthe-kicker">
                  {currentVideo
                    ? `${currentVideo.rubric} • ${currentVideo.presenter}`
                    : "ZEINI CANAL INFO"}
                </div>
                <h2 style={{ fontSize: 14, fontWeight: 800, color: "#062A4E", marginTop: 3 }}>
                  {currentVideo?.title ?? "Antenne officielle ZEINI CANAL INFO"}
                </h2>
              </div>

              {currentVideo && (
                <div className="player-summary-box">
                  <p className="player-summary">{currentVideo.summary}</p>
                  {currentVideo.audioUrl ? (
                    <div style={{ marginTop: 12 }}>
                      <AudioEmbedPlayer
                        url={currentVideo.audioUrl}
                        title={currentVideo.title}
                        subtitle={currentVideo.presenter}
                      />
                    </div>
                  ) : null}
                  {(currentVideo.keyPoints ?? []).length > 0 && (
                    <div className="keypoints-grid">
                      {(currentVideo.keyPoints ?? []).map((point) => (
                        <div className="kp-item" key={point}>
                          ✓ {point}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {broadcasts.length > 0 && (
                <div className="vid-strip-wrap">
                  <div className="vid-strip-label">
                    Sélectionner une édition vidéo sur ZEINI CANAL INFO
                  </div>
                  <div className="vid-strip">
                    {broadcasts.map((video) => (
                      <button
                        key={video.id}
                        type="button"
                        className={`vid-card${video.id === selectedVideo ? " active" : ""}`}
                        onClick={() => selectVideo(video.id)}
                      >
                        <div className="vid-thumb">
                          {video.thumbnail ? (
                            <img src={video.thumbnail} alt={video.title} loading="lazy" />
                          ) : (
                            <div
                              style={{
                                width: "100%",
                                height: "100%",
                                display: "grid",
                                placeItems: "center",
                                color: "#BAE6FD",
                                fontSize: 22,
                              }}
                            >
                              🎬
                            </div>
                          )}
                          <span className={`vid-dur${video.isLive ? " live" : ""}`}>
                            {video.duration}
                          </span>
                        </div>
                        <div className="vid-show">{video.showName}</div>
                        <div className="vid-name">{video.title}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <aside className="sidebar">
              <div className="brand-side-card">
                <div className="brand-side-logo">
                  <ZeiniLogo variant="square" gid="zeiniGradSide" />
                </div>
                <div className="brand-side-foot">
                  <span>🛡 Média Officiel Certifié</span>
                  <button type="button" className="link-btn" onClick={() => go("logo-officiel")}>
                    Charte &amp; Logo HD →
                  </button>
                </div>
              </div>
              <div className="wire-card">
                <div className="wire-head">
                  <span>● FIL D’INFORMATION CONTINU</span>
                  <span style={{ color: "#BAE6FD" }}>24h/24</span>
                </div>
                <div>
                  {ticker.length > 0 ? (
                    ticker.map((item) => (
                      <div className="wire-item" key={item.id}>
                        <div className="wire-meta">
                          <span className={`wire-time${item.urgent ? " urgent" : ""}`}>
                            {item.urgent
                              ? "EN DIRECT"
                              : item.badge.split("•")[0]?.trim() ?? item.badge}
                          </span>
                          <span className="wire-tag">
                            {item.badge.split("•")[1]?.trim() ?? "INFO"}
                          </span>
                        </div>
                        <p className="wire-desc">{item.text}</p>
                      </div>
                    ))
                  ) : (
                    <div className="wire-item">
                      <p className="wire-desc" style={{ color: "#64748B" }}>
                        Fil d&apos;information prêt pour vos prochaines dépêches en direct.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* SECTION 2: ACTUALITÉS & DOSSIERS */}
        <section id="actualites" className="news-section">
          <div className="container">
            <div className="sec-header">
              <div>
                <div className="sec-kicker">📰 RÉDACTION ZEINI CANAL INFO</div>
                <h2 className="sec-title">Actualités, Reportages &amp; Grands Dossiers</h2>
              </div>
              <div className="rubric-pills">
                {RUBRICS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`pill-btn${rubric === item ? " active" : ""}`}
                    onClick={() => setRubricAndScroll(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {lead ? (
              <>
                <Link href={`/article/${lead.id}`} className="lead-article" style={{ textDecoration: "none", color: "inherit" }}>
                  <div
                    className="lead-img-wrap"
                    style={lead.imageFit === "contain" ? { background: "#0F172A" } : undefined}
                  >
                    <img
                      src={lead.image}
                      alt={lead.title}
                      loading="lazy"
                      style={
                        lead.imageFit === "contain"
                          ? { objectFit: "contain" }
                          : lead.imageFit === "natural"
                            ? { height: "auto", objectFit: "contain" }
                            : undefined
                      }
                    />
                    <span
                      className="badge-une"
                      style={{ background: rubricColor(lead.rubric) }}
                    >
                      À LA UNE • {lead.rubric}
                      {lead.typeId != null && typeById.get(lead.typeId)
                        ? ` • ${typeById.get(lead.typeId)!.icon} ${typeById.get(lead.typeId)!.name}`
                        : ""}
                      {lead.videoUrl ? " • 🎬" : ""}
                      {lead.audioUrl ? " • 🎙️" : ""}
                    </span>
                  </div>
                  <div className="lead-body">
                    <div>
                      <div className="art-meta">
                        {lead.publishedAt} • {lead.readTime}
                      </div>
                      <h3 className="lead-title">{lead.title}</h3>
                      <p className="lead-sub">{lead.subtitle}</p>
                    </div>
                    <div className="lead-foot">
                      <span style={{ color: "#334155", fontWeight: 700 }}>
                        {lead.author}
                      </span>
                      <span
                        className="read-link"
                        style={{
                          background: rubricColor(lead.rubric),
                          color: "#FFFFFF",
                          padding: "7px 14px",
                          borderRadius: 8,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        LIRE LA SUITE →
                      </span>
                    </div>
                  </div>
                </Link>
                {rest.length > 0 && (
                  <div className="articles-grid">
                    {rest.map((article) => {
                      const saved = bookmarks.includes(article.id);
                      return (
                        <Link
                          href={`/article/${article.id}`}
                          className="art-card"
                          key={article.id}
                          style={{ textDecoration: "none", color: "inherit" }}
                        >
                          <div>
                            <div
                              className="art-img-wrap"
                              style={
                                article.imageFit === "contain" || article.imageFit === "natural"
                                  ? { background: "#0F172A" }
                                  : undefined
                              }
                            >
                              <img
                                src={article.image}
                                alt={article.title}
                                loading="lazy"
                                style={
                                  article.imageFit === "contain" || article.imageFit === "natural"
                                    ? { objectFit: "contain" }
                                    : undefined
                                }
                              />
                              <span
                                className="art-rubric"
                                style={{ background: rubricColor(article.rubric) }}
                              >
                                {article.rubric}
                                {article.typeId != null && typeById.get(article.typeId)
                                  ? ` • ${typeById.get(article.typeId)!.icon} ${typeById.get(article.typeId)!.name}`
                                  : ""}
                                {article.videoUrl ? " • 🎬" : ""}
                                {article.audioUrl ? " • 🎙️" : ""}
                              </span>
                              <button
                                type="button"
                                className={`bookmark-btn${saved ? " saved" : ""}`}
                                aria-label={saved ? "Retirer des favoris" : "Ajouter aux favoris"}
                                onClick={(event) => { event.preventDefault(); event.stopPropagation(); toggleBookmark(article.id);
                                }}
                              >
                                ★
                              </button>
                            </div>
                            <div className="art-content">
                              <div className="art-meta">
                                {article.location} • {article.publishedAt}
                              </div>
                              <h3 className="art-title">{article.title}</h3>
                              <p className="art-sub">{article.subtitle}</p>
                            </div>
                          </div>
                          <div className="art-footer" style={{ padding: "10px 14px" }}>
                            <span style={{ color: "#64748B" }}>
                              {formatNumber(article.views)} vues
                            </span>
                            <span
                              className="read-link"
                              style={{
                                background: rubricColor(article.rubric),
                                color: "#FFFFFF",
                                padding: "6px 12px",
                                borderRadius: 7,
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 5,
                                fontSize: 11,
                              }}
                            >
                              LIRE LA SUITE →
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="empty-state">
                <strong>
                  {articles.length === 0
                    ? "Aucune publication en ligne pour le moment."
                    : "Aucun article ne correspond à ces filtres."}
                </strong>
                {articles.length > 0 && (
                  <>
                    <br />
                    <button
                      type="button"
                      className="btn-navy"
                      style={{ marginTop: 12 }}
                      onClick={resetFilters}
                    >
                      Réinitialiser les filtres
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        {/* SECTION AUDIOS / PODCASTS / RADIO (affichée dès qu'au moins un audio est publié) */}
        {audios.length > 0 && (
          <section
            id="audios"
            style={{
              padding: "36px 0",
              background: "#F8FAFC",
              borderBottom: "1px solid #E2E8F0",
            }}
          >
            <div className="container">
              <div className="sec-header" style={{ marginBottom: 20 }}>
                <div>
                  <div className="sec-kicker">🎙️ STUDIO AUDIO &amp; PODCASTS</div>
                  <h2 className="sec-title">Éditions Audio, Bulletins &amp; Podcasts</h2>
                </div>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                  gap: 16,
                }}
              >
                {audios.map((aud) => (
                  <div key={aud.id} className="form-card" style={{ padding: 16 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 8,
                        marginBottom: 8,
                        fontSize: 11,
                        fontWeight: 800,
                        color: "#077EC0",
                      }}
                    >
                      <span>{aud.rubric}</span>
                      <span>{aud.duration || aud.publishedAt}</span>
                    </div>
                    <AudioEmbedPlayer
                      url={aud.audioUrl}
                      title={aud.title}
                      subtitle={aud.speaker}
                    />
                    {aud.description && (
                      <p style={{ fontSize: 12.5, color: "#475569", marginTop: 10 }}>
                        {aud.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* SECTION 3: GRILLE TV */}
        {/* SECTION À PROPOS */}
        <section id="a-propos" className="about-sec">
          <div className="container">
            <div className="sec-kicker">📡 PRÉSENTATION DU MÉDIA</div>
            <h2 className="sec-title">ZEINI CANAL INFOS</h2>
            <p className="about-tagline">Votre source d&apos;information au quotidien</p>
            <div className="about-body">
              <p>ZEINI CANAL INFOS est un média d&apos;information en ligne consacré à la couverture de l&apos;actualité locale, régionale, nationale et internationale.</p>
              <p>Basé dans la région de Kidal, au nord du Mali, ZEINI CANAL INFOS se donne pour mission d&apos;informer le public à travers des informations fiables, des reportages, des enquêtes, des analyses et des actualités en temps réel.</p>
              <p>Le média s&apos;intéresse particulièrement aux domaines de la société, de la politique, de l&apos;économie, de l&apos;éducation, de la culture, de la sécurité, de l&apos;environnement et du développement.</p>
              <p>À travers sa plateforme numérique, ZEINI CANAL INFOS entend rapprocher l&apos;information des citoyens, valoriser les réalités locales et donner une visibilité aux événements qui marquent la vie des populations.</p>
              <p><strong>ZEINI CANAL INFOS : informer, éclairer et rapprocher les communautés.</strong></p>
              <p>Zone de couverture : Kidal, Azawad, Mali, Afrique et international.</p>
              <p>Implantation : Kidal, région de Kidal, Mali.</p>
            </div>
          </div>
        </section>

        <section id="grille-tv" className="schedule-sec">
          <div className="container">
            <div className="schedule-box">
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#029BE0", letterSpacing: "0.08em" }}>
                    PROGRAMMATION QUOTIDIENNE (GMT / UTC+1)
                  </div>
                  <h2 style={{ fontSize: 24, fontWeight: 800, marginTop: 4 }}>
                    Grille Antenne de ZEINI CANAL INFO
                  </h2>
                </div>
                <button type="button" className="live-cta" onClick={() => go("direct-une")}>
                  📺 Regarder le direct
                </button>
              </div>
              <div className="schedule-grid">
                {schedule.length > 0 ? (
                  schedule.map((item: ScheduleRow) => (
                    <div className="schedule-card" key={item.id}>
                      <span className="schedule-time">{item.timeLabel}</span>
                      <h3 className="schedule-title">{item.title}</h3>
                      <p className="schedule-format">{item.description}</p>
                    </div>
                  ))
                ) : (
                  <div className="schedule-card" style={{ gridColumn: "1 / -1" }}>
                    <p className="schedule-format">
                      La nouvelle grille officielle des programmes sera publiée prochainement.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: LOGO ORIGINAL OFFICIEL */}
        <section id="logo-officiel" className="logo-sec">
          <div className="container logo-grid">
            <div className="logo-frame">
              <ZeiniLogo variant="square" gid="zeiniGradOfficial" svgId="officialLogoSvg" />
            </div>
            <div>
              <div className="sec-kicker">✨ IDENTITÉ VISUELLE OFFICIELLE INTACTE</div>
              <h2 className="sec-title" style={{ marginBottom: 12 }}>
                Logo Original de ZEINI CANAL INFO
              </h2>
              <p style={{ fontSize: 14, color: "#334155", lineHeight: 1.65 }}>
                Conformément à la charte d’origine du média, l’emblème officiel de{" "}
                <strong>ZEINI CANAL INFO</strong> est intégré dans son intégralité stricte, sans aucune
                altération : le cercle bleu dégradé au triangle de lecture blanc arrondi, l’inscription
                supérieure en caractères Tifinagh (<strong>ⵣⴰⵉⵏⵉ ⵢⴷⴰⴶ ⴰⵏ ⵀⴰⵐⴰⵏ</strong>), le bloc
                typographique empilé <strong>ZEINI CANAL INFO</strong> et la devise fondatrice{" "}
                <em>« J’ai une nation qui m’attend »</em> sur son fond clair d’origine <code>#F5F5F5</code>.
              </p>
              <div className="swatches">
                <div className="swatch">
                  <strong>Bleu Marine</strong>
                  <br />
                  <code>#062A4E</code>
                </div>
                <div className="swatch">
                  <strong>Azur Antenne</strong>
                  <br />
                  <code>#029BE0 → #0B5C98</code>
                </div>
                <div className="swatch">
                  <strong>Fond Original</strong>
                  <br />
                  <code>#F5F5F5</code>
                </div>
              </div>
              <div className="dl-row">
                <button type="button" className="btn-navy" onClick={downloadPng}>
                  ⬇ Télécharger PNG HD (1080×1080)
                </button>
                <button type="button" className="btn-light" onClick={downloadSvg}>
                  ⬇ SVG Vectoriel
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: RÉDACTION & NEWSLETTER */}
        <section id="redaction" className="redac-sec">
          <div className="container redac-grid">
            <div className="form-card">
              <div className="sec-kicker">💬 CORRESPONDANTS &amp; TÉMOINS CITOYENS</div>
              <h3 style={{ fontSize: 20, fontWeight: 800, margin: "6px 0 8px" }}>
                Transmettre une information à la rédaction
              </h3>
              <p style={{ fontSize: 13, color: "#475569", marginBottom: 14 }}>
                Vous souhaitez signaler une initiative locale, un événement culturel ou un sujet de
                terrain ? Notre cellule de vérification examine chaque témoignage.
              </p>
              <RedactionForm contactEmail={CONTACT_EMAIL} contactPhone={CONTACT_PHONE} contactPhoneTel={CONTACT_PHONE_TEL} />
            </div>
            <div className="news-card-box">
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#7DD3FC", letterSpacing: "0.08em" }}>
                  📬 LA LETTRE QUOTIDIENNE
                </div>
                <h3 style={{ fontSize: 21, fontWeight: 800, margin: "8px 0 10px" }}>
                  Recevez chaque soir l’essentiel de ZEINI CANAL INFO
                </h3>
                <p style={{ fontSize: 13, color: "#E0F2FE", lineHeight: 1.6 }}>
                  Les synthèses du Grand Journal de 20H, les grands entretiens « J’ai une nation qui
                  m’attend » et nos reportages exclusifs directement dans votre boîte de réception.
                </p>
              </div>
              <form
                style={{ marginTop: 18, display: "flex", flexWrap: "wrap", gap: 8 }}
                onSubmit={(event) => void submitNewsletter(event)}
              >
                <input
                  type="email"
                  name="email"
                  required
                  placeholder="Votre adresse e-mail…"
                  style={{
                    flex: 1,
                    minWidth: 200,
                    padding: "12px 14px",
                    borderRadius: 12,
                    border: "none",
                    fontSize: 13,
                    color: "#062A4E",
                  }}
                />
                <button
                  type="submit"
                  className="live-cta"
                  style={{ padding: "12px 18px" }}
                  disabled={newsState.status === "sending"}
                >
                  {newsState.status === "sending" ? "Inscription…" : "S’abonner gratuitement"}
                </button>
                {newsState.status === "ok" && <p className="form-status ok">✓ {newsState.message}</p>}
                {newsState.status === "err" && <p className="form-status err">⚠ {newsState.message}</p>}
                <p className="form-hint" style={{ color: "#BAE6FD", width: "100%" }}>
                  {formatNumber(subscriberCount)} abonnés reçoivent déjà la lettre quotidienne.
                </p>
              </form>
            </div>
          </div>
        </section>
      </main>

      {/* Official Footer */}
      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div className="footer-logo-box">
                <ZeiniLogo variant="footer" gid="zeiniGradFooter" />
              </div>
              <p style={{ fontSize: 13, color: "#CBD5E1", maxWidth: 420, lineHeight: 1.6 }}>
                <strong>ZEINI CANAL INFO</strong> — Média d’information générale, de reportages de
                proximité, de débat citoyen et de valorisation culturelle. Fidèle à sa devise :{" "}
                <em>« J’ai une nation qui m’attend »</em>.
              </p>
              {Object.values(socialLinks).some(Boolean) && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
                  {SOCIAL_NETWORKS.map(({ key, label, url }) => {
                    const href = String(socialLinks[key] ?? "").trim();
                    if (!href) return null;
                    return (
                      <a
                        key={key}
                        href={href.startsWith("http") ? href : `${url}${href}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${label} — ${href}`}
                        title={label}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 34,
                          height: 34,
                          borderRadius: 10,
                          background: "rgba(255,255,255,0.12)",
                          textDecoration: "none",
                        }}
                      >
                        <SocialIcon network={key} size={20} />
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
            <div>
              <h4 style={{ fontSize: 11, fontWeight: 800, color: "#029BE0", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Rubriques Éditoriales
              </h4>
              <ul className="footer-links">
                {RUBRICS.filter((item) => item !== "Tout").map((item) => (
                  <li key={item}>
                    <button
                      type="button"
                      onClick={() => {
                        setRubricAndScroll(item);
                        go("actualites");
                      }}
                    >
                      {item}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 style={{ fontSize: 11, fontWeight: 800, color: "#029BE0", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Antenne &amp; Identité
              </h4>
              <ul className="footer-links">
                <li>
                  <button type="button" onClick={() => go("direct-une")}>
                    Web TV Direct 24/7
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go("grille-tv")}>
                    Grille des Programmes
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go("logo-officiel")}>
                    Logo Original Officiel (HD)
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go("redaction")}>
                    Contacter la Rédaction
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <h4 style={{ fontSize: 11, fontWeight: 800, color: "#029BE0", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Contact
              </h4>
              <ul className="footer-links">
                <li>
                  <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: "#CBD5E1", fontSize: 13 }}>
                    ✉ {CONTACT_EMAIL}
                  </a>
                </li>
                <li>
                  <a href={`tel:${CONTACT_PHONE_TEL}`} style={{ color: "#CBD5E1", fontSize: 13 }}>
                    ☎ {CONTACT_PHONE}
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div style={{ marginTop: 28, paddingTop: 18, borderTop: "1px solid rgba(255,255,255,0.1)", fontSize: 13, lineHeight: 1.8 }}>
            <div style={{ fontWeight: 800, color: "#FFFFFF" }}>📍 Région : Algérie</div>
            <div style={{ color: "#CBD5E1" }}>
              Site développé par les teams{" "}
              <a href="https://www.sitdoworldinformatique.site/" target="_blank" rel="noopener noreferrer" style={{ color: "#7DD3FC", fontWeight: 800, textDecoration: "underline" }}>
                SITDOWORLD INFORMATIQUE
              </a>
            </div>
            <div style={{ color: "#CBD5E1" }}>
              Contact développeur :{" "}
              <a href="mailto:sitdoworldinformatique@gmail.com" style={{ color: "#BAE6FD", fontWeight: 700 }}>
                sitdoworldinformatique@gmail.com
              </a>
            </div>
            <div style={{ color: "#CBD5E1" }}>
              WhatsApp développeur :{" "}
              <a href="https://wa.me/213833358006" target="_blank" rel="noopener noreferrer" style={{ color: "#BAE6FD", fontWeight: 700 }}>
                0833358006
              </a>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© 2026 ZEINI CANAL INFO — J’ai une nation qui m’attend. Tous droits réservés.</span>
            <span style={{ color: "#7DD3FC", fontWeight: 700 }}>ⵣⴰⵉⵏⵉ ⵢⴷⴰⴶ ⴰⵏ ⵀⴰⵐⴰⵏ</span>
          </div>
          <div className="admin-corner-row">
            <Link href="/admin" className="admin-corner-btn" title="Accès réservé à l'administration">
              🔐 Admin
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="mobile-tabbar" aria-label="Navigation mobile">
        <button
          type="button"
          className="tab-btn active"
          onClick={() => go("direct-une")}
        >
          <span>📺</span>
          <span>Direct</span>
        </button>
        <button
          type="button"
          className="tab-btn"
          onClick={() => {
            setOnlyFavs(false);
            go("actualites");
          }}
        >
          <span>📰</span>
          <span>Actus</span>
        </button>
        <button type="button" className="tab-btn" onClick={() => go("grille-tv")}>
          <span>🕒</span>
          <span>Grille</span>
        </button>
        <button
          type="button"
          className="tab-btn"
          onClick={() => {
            setOnlyFavs((prev) => !prev);
            go("actualites");
          }}
        >
          <span>★</span>
          <span>Favoris ({favCount})</span>
        </button>
        <button type="button" className="tab-btn" onClick={() => go("logo-officiel")}>
          <span>✨</span>
          <span>Logo HD</span>
        </button>
      </nav>

      {/* Full Article Reader Modal */}
      <div
        className={`modal-backdrop${currentArticle ? " open" : ""}`}
        onClick={closeArticle}
        role="presentation"
      >
        <article className="modal-sheet" onClick={(event) => event.stopPropagation()}>
          <div className="modal-top">
            <ZeiniLogo variant="modal" gid="zeiniGradModal" />
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button type="button" className="btn-navy" style={{ padding: "7px 12px", fontSize: 11 }} onClick={speak}>
                {speaking ? "⏹ Arrêter" : "🔊 Écouter"}
              </button>
              <button
                type="button"
                className="btn-light"
                style={{ padding: "7px 11px", fontSize: 12 }}
                onClick={closeArticle}
                aria-label="Fermer l’article"
              >
                ✕
              </button>
            </div>
          </div>
          <div className="modal-body">
            {currentArticle && (
              <>
                <div className="sec-kicker" style={{ marginBottom: 8 }}>
                  {currentArticle.rubric}
                  {currentArticle.typeId != null && typeById.get(currentArticle.typeId)
                    ? ` • ${typeById.get(currentArticle.typeId)!.icon} ${typeById.get(currentArticle.typeId)!.name}`
                    : ""}
                </div>
                <h1 style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.3, color: "#062A4E" }}>
                  {currentArticle.title}
                </h1>
                <p style={{ marginTop: 10, fontSize: 15, color: "#475569", lineHeight: 1.55 }}>
                  {currentArticle.subtitle}
                </p>
                <div
                  style={{
                    margin: "14px 0",
                    paddingTop: 12,
                    borderTop: "1px solid #F1F5F9",
                    fontSize: 12,
                    color: "#64748B",
                  }}
                >
                  <strong>{currentArticle.author}</strong> • {currentArticle.location} •{" "}
                  {currentArticle.publishedAt} • {currentArticle.readTime} •{" "}
                  {formatNumber(currentArticle.views)} lectures
                </div>
                <figure
                  style={{
                    margin: "16px 0",
                    borderRadius: 14,
                    overflow: "hidden",
                    border: "1px solid #E2E8F0",
                    background:
                      currentArticle.imageFit === "contain" ? "#0F172A" : "#F5F5F5",
                  }}
                >
                  <img
                    src={currentArticle.image}
                    alt={currentArticle.title}
                    style={
                      currentArticle.imageFit === "natural"
                        ? { width: "100%", height: "auto", objectFit: "contain", display: "block" }
                        : currentArticle.imageFit === "contain"
                          ? { width: "100%", maxHeight: 460, objectFit: "contain", display: "block" }
                          : { width: "100%", maxHeight: 360, objectFit: "cover", display: "block" }
                    }
                  />
                  {currentArticle.imageCaption && (
                    <figcaption
                      style={{
                        padding: "9px 14px",
                        fontSize: 12,
                        color: "#475569",
                        fontStyle: "italic",
                        background: "#F5F5F5",
                      }}
                    >
                      {currentArticle.imageCaption}
                    </figcaption>
                  )}
                </figure>

                {currentArticle.audioUrl ? (
                  <div style={{ margin: "16px 0" }}>
                    <AudioEmbedPlayer
                      url={currentArticle.audioUrl}
                      title={currentArticle.audioTitle || currentArticle.title}
                      subtitle={currentArticle.author}
                    />
                  </div>
                ) : null}

                {currentArticle.videoUrl ? (
                  <div style={{ margin: "16px 0" }}>
                    <VideoEmbedPlayer
                      url={currentArticle.videoUrl}
                      title={currentArticle.videoTitle || currentArticle.title}
                      poster={currentArticle.image}
                    />
                  </div>
                ) : null}
                <div className="modal-actions">
                  <button
                    type="button"
                    className={bookmarks.includes(currentArticle.id) ? "btn-navy" : "btn-light"}
                    onClick={() => toggleBookmark(currentArticle.id)}
                  >
                    {bookmarks.includes(currentArticle.id) ? "★ Dans vos favoris" : "☆ Ajouter aux favoris"}
                  </button>
                  <a
                    className="btn-light"
                    href={`/article/${currentArticle.id}`}
                    style={{ textDecoration: "none", display: "inline-flex", alignItems: "center" }}
                  >
                    Page complète ↗
                  </a>
                </div>
                {currentArticle.content.map((paragraph, index) => (
                  <p className="editorial-p" key={index}>
                    {paragraph}
                  </p>
                ))}
                <div className="modal-tags">
                  {currentArticle.tags.map((tag) => (
                    <span className="modal-tag" key={tag}>
                      #{tag}
                    </span>
                  ))}
                </div>
                <div
                  style={{
                    marginTop: 20,
                    paddingTop: 14,
                    borderTop: "1px solid #E2E8F0",
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#062A4E",
                  }}
                >
                  © ZEINI CANAL INFO — J’ai une nation qui m’attend
                </div>
              </>
            )}
          </div>
        </article>
      </div>

      {/* Toast */}
      <div className={`toast${toast ? " show" : ""}`} role="status" aria-live="polite">
        {toast ? `✓ ${toast.text}` : ""}
      </div>
    </>
  );
}
