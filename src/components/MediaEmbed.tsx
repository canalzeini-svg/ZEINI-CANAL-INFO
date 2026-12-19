"use client";

import { parseAudioSource, parseVideoSource } from "@/lib/media-embed";

export function VideoEmbedPlayer({
  url,
  title,
  poster,
  autoPlay = false,
  compact = false,
}: {
  url: string;
  title?: string;
  poster?: string;
  autoPlay?: boolean;
  compact?: boolean;
}) {
  const parsed = parseVideoSource(url);
  if (!parsed) return null;

  if (parsed.mode === "video-file") {
    return (
      <div
        style={{
          width: "100%",
          borderRadius: compact ? 0 : 14,
          overflow: "hidden",
          background: "#041C35",
          border: compact ? "none" : "1px solid #CBD5E1",
        }}
      >
        <video
          src={parsed.src}
          poster={poster || undefined}
          controls
          playsInline
          autoPlay={autoPlay}
          preload="metadata"
          style={{
            width: "100%",
            maxHeight: compact ? "100%" : 520,
            aspectRatio: compact ? "16 / 9" : undefined,
            display: "block",
            background: "#000000",
          }}
        >
          Votre navigateur ne prend pas en charge la lecture vidéo HTML5.
        </video>
        {!compact && title && (
          <div
            style={{
              padding: "9px 14px",
              background: "#062A4E",
              color: "#E0F2FE",
              fontSize: 12,
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <span>🎬 {title}</span>
            <span style={{ color: "#7DD3FC", fontSize: 11 }}>{parsed.platform}</span>
          </div>
        )}
      </div>
    );
  }

  if (parsed.mode === "iframe") {
    const isVertical = parsed.aspect === "vertical";
    const isCard = parsed.aspect === "card";
    const srcWithAuto =
      autoPlay && parsed.embedUrl.includes("youtube.com/embed/")
        ? `${parsed.embedUrl}${parsed.embedUrl.includes("?") ? "&" : "?"}autoplay=1`
        : parsed.embedUrl;

    return (
      <div
        style={{
          width: "100%",
          borderRadius: compact ? 0 : 14,
          overflow: "hidden",
          background: "#041C35",
          border: compact ? "none" : "1px solid #CBD5E1",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: !compact && isVertical ? 400 : !compact && isCard ? 560 : "100%",
            margin: "0 auto",
            aspectRatio: compact
              ? "16 / 9"
              : isVertical
                ? "9 / 16"
                : isCard
                  ? undefined
                  : "16 / 9",
            minHeight: !compact && isCard ? 520 : undefined,
            background: "#000000",
          }}
        >
          <iframe
            src={srcWithAuto}
            title={title || parsed.platform}
            style={{
              width: "100%",
              height: !compact && isCard ? 540 : "100%",
              border: 0,
              display: "block",
            }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowFullScreen
            loading="lazy"
          />
        </div>
        {!compact && (
          <div
            style={{
              padding: "9px 14px",
              background: "#062A4E",
              color: "#E0F2FE",
              fontSize: 12,
              fontWeight: 700,
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <span>🎬 {title || `Vidéo ${parsed.platform}`}</span>
            <a
              href={parsed.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#7DD3FC", fontSize: 11, textDecoration: "none" }}
            >
              {parsed.platform} ↗
            </a>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        padding: 16,
        borderRadius: 14,
        border: "1px solid #CBD5E1",
        background: "#F8FAFC",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <div>
        <div style={{ fontSize: 11, fontWeight: 800, color: "#077EC0", textTransform: "uppercase" }}>
          🎬 LIEN VIDÉO EXTERNE ({parsed.platform})
        </div>
        <div style={{ fontSize: 14, fontWeight: 800, color: "#062A4E", marginTop: 3 }}>
          {title || "Regarder la vidéo sur la plateforme d'origine"}
        </div>
      </div>
      <a
        href={parsed.originalUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="live-cta"
        style={{ textDecoration: "none" }}
      >
        ▶ Ouvrir la vidéo ↗
      </a>
    </div>
  );
}

export function AudioEmbedPlayer({
  url,
  title,
  subtitle,
}: {
  url: string;
  title?: string;
  subtitle?: string;
}) {
  const parsed = parseAudioSource(url);
  if (!parsed) return null;

  if (parsed.mode === "iframe") {
    return (
      <div
        style={{
          borderRadius: 14,
          overflow: "hidden",
          border: "1px solid #CBD5E1",
          background: "#FFFFFF",
        }}
      >
        <iframe
          src={parsed.embedUrl}
          title={title || parsed.platform}
          style={{ width: "100%", height: parsed.height, border: 0, display: "block" }}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      style={{
        borderRadius: 14,
        border: "1px solid #CBD5E1",
        background: "linear-gradient(135deg, #062A4E, #0B5C98)",
        color: "#FFFFFF",
        padding: "14px 16px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          marginBottom: 10,
        }}
      >
        <div>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: "#7DD3FC", letterSpacing: "0.06em" }}>
            🎙️ ÉCOUTE AUDIO • {parsed.formatLabel}
          </div>
          <div style={{ fontSize: 14.5, fontWeight: 800, marginTop: 2 }}>
            {title || "Enregistrement audio ZEINI CANAL INFO"}
          </div>
          {subtitle && (
            <div style={{ fontSize: 12, color: "#BAE6FD", marginTop: 2 }}>{subtitle}</div>
          )}
        </div>
        <a
          href={parsed.src}
          download
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: "#E0F2FE",
            background: "rgba(255,255,255,0.14)",
            padding: "5px 10px",
            borderRadius: 8,
            textDecoration: "none",
          }}
        >
          ⬇ Audio
        </a>
      </div>
      <audio
        controls
        preload="metadata"
        src={parsed.src}
        style={{ width: "100%", height: 40, display: "block" }}
      >
        Votre navigateur ne supporte pas le lecteur audio HTML5.
      </audio>
    </div>
  );
}
