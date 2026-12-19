export type ParsedVideoEmbed =
  | {
      mode: "video-file";
      src: string;
      platform: string;
      aspect: "landscape";
    }
  | {
      mode: "iframe";
      embedUrl: string;
      originalUrl: string;
      platform: string;
      aspect: "landscape" | "vertical" | "card";
    }
  | {
      mode: "external";
      originalUrl: string;
      platform: string;
    };

export type ParsedAudioEmbed =
  | {
      mode: "audio-file";
      src: string;
      formatLabel: string;
    }
  | {
      mode: "iframe";
      embedUrl: string;
      platform: string;
      height: number;
    };

export const CHUNK_RAW_BYTES = 192 * 1024; // 196 608 octets (multiple exact de 3 pour Base64 rapide sur Vercel + D1)

const TRUSTED_IFRAME_HOSTS = [
  "www.youtube.com",
  "youtube.com",
  "www.youtube-nocookie.com",
  "www.facebook.com",
  "web.facebook.com",
  "www.tiktok.com",
  "www.instagram.com",
  "instagram.com",
  "platform.twitter.com",
  "player.vimeo.com",
  "www.dailymotion.com",
  "geo.dailymotion.com",
  "t.me",
  "www.linkedin.com",
  "w.soundcloud.com",
  "open.spotify.com",
  "rumble.com",
  "odysee.com",
];

function extractIframeSrc(raw: string): string | null {
  if (!raw.includes("<iframe")) return null;
  const match = raw.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
  if (!match?.[1]) return null;
  const candidate = match[1].replace(/&amp;/g, "&").trim();
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:") return null;
    if (TRUSTED_IFRAME_HOSTS.some((h) => parsed.hostname === h || parsed.hostname.endsWith(`.${h}`))) {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function inferMimeTypeFromName(
  fileName: string,
  fallbackType: string,
  expectedKind: "image" | "audio" | "video",
): string {
  const cleanType = (fallbackType || "").trim().toLowerCase();
  const ext = (fileName.split(".").pop() || "").trim().toLowerCase();

  if (expectedKind === "audio") {
    const audioMap: Record<string, string> = {
      mp3: "audio/mpeg",
      mpeg: "audio/mpeg",
      mp4: "audio/mp4",
      m4a: "audio/mp4",
      m4b: "audio/mp4",
      wav: "audio/wav",
      wave: "audio/wav",
      ogg: "audio/ogg",
      oga: "audio/ogg",
      opus: "audio/opus",
      aac: "audio/aac",
      flac: "audio/flac",
      webm: "audio/webm",
      amr: "audio/amr",
      "3gp": "audio/3gpp",
      aif: "audio/aiff",
      aiff: "audio/aiff",
      wma: "audio/x-ms-wma",
    };
    if (ext && audioMap[ext]) return audioMap[ext];
    if (cleanType.startsWith("audio/") || cleanType === "video/mp4") return cleanType;
    return "audio/mpeg";
  }

  if (expectedKind === "video") {
    const videoMap: Record<string, string> = {
      mp4: "video/mp4",
      m4v: "video/mp4",
      webm: "video/webm",
      mov: "video/quicktime",
      qt: "video/quicktime",
      ogv: "video/ogg",
      ogg: "video/ogg",
      "3gp": "video/3gpp",
      mkv: "video/x-matroska",
      avi: "video/x-msvideo",
      mpeg: "video/mpeg",
      mpg: "video/mpeg",
    };
    if (ext && videoMap[ext]) return videoMap[ext];
    if (cleanType.startsWith("video/")) return cleanType;
    return "video/mp4";
  }

  const imageMap: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    jfif: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    avif: "image/avif",
    gif: "image/gif",
    svg: "image/svg+xml",
    bmp: "image/bmp",
    ico: "image/x-icon",
    apng: "image/apng",
    tif: "image/tiff",
    tiff: "image/tiff",
    heic: "image/heic",
    heif: "image/heif",
  };
  if (ext && imageMap[ext]) return imageMap[ext];
  if (cleanType.startsWith("image/")) return cleanType;
  return "image/jpeg";
}

export function extractYouTubeId(rawUrl: string): { id: string; isShorts: boolean } | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^(www\.|m\.|music\.)/, "").toLowerCase();
    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? { id, isShorts: false } : null;
    }
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      const v = parsed.searchParams.get("v");
      if (v && /^[A-Za-z0-9_-]{6,20}$/.test(v)) return { id: v, isShorts: false };
      const parts = parsed.pathname.split("/").filter(Boolean);
      if ((parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live" || parts[0] === "v") && parts[1]) {
        const id = parts[1];
        if (/^[A-Za-z0-9_-]{6,20}$/.test(id)) {
          return { id, isShorts: parts[0] === "shorts" };
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function getAutoThumbnailForVideoUrl(rawUrl: string): string | null {
  const yt = extractYouTubeId(rawUrl.trim());
  if (yt) {
    return `https://i.ytimg.com/vi/${yt.id}/hqdefault.jpg`;
  }
  return null;
}

/**
 * Analyse n'importe quelle URL ou code d'intégration vidéo (fichier direct, /api/media,
 * YouTube, Facebook, TikTok, Instagram, X/Twitter, Dailymotion, Vimeo, Telegram, LinkedIn…).
 */
export function parseVideoSource(rawInput: string): ParsedVideoEmbed | null {
  const trimmed = (rawInput || "").trim();
  if (!trimmed) return null;

  // 1. Code <iframe src="..."> collé depuis un réseau social
  const iframeSrc = extractIframeSrc(trimmed);
  if (iframeSrc) {
    const lower = iframeSrc.toLowerCase();
    const isVertical =
      lower.includes("tiktok.com") ||
      lower.includes("/reel/") ||
      lower.includes("shorts");
    return {
      mode: "iframe",
      embedUrl: iframeSrc,
      originalUrl: iframeSrc,
      platform: "Intégration Réseau Social",
      aspect: isVertical ? "vertical" : "landscape",
    };
  }

  // 2. Vidéo importée sur le site (/api/media/...) ou data:video/...
  if (trimmed.startsWith("/api/media/") || /^data:video\//i.test(trimmed)) {
    return {
      mode: "video-file",
      src: trimmed,
      platform: "Vidéo ZEINI CANAL INFO",
      aspect: "landscape",
    };
  }

  // 3. Fichier vidéo direct (.mp4, .webm, .mov, .ogv, .m4v, .mkv, .3gp...)
  if (/^https?:\/\/[^\s]+\.(mp4|m4v|webm|mov|ogv|ogg|mkv|3gp|avi|mpeg|mpg)(\?[^\s]*)?$/i.test(trimmed)) {
    return {
      mode: "video-file",
      src: trimmed,
      platform: "Fichier vidéo direct",
      aspect: "landscape",
    };
  }

  // 4. Analyse des plateformes sociales
  const yt = extractYouTubeId(trimmed);
  if (yt) {
    return {
      mode: "iframe",
      embedUrl: `https://www.youtube.com/embed/${yt.id}?rel=0&playsinline=1`,
      originalUrl: trimmed,
      platform: yt.isShorts ? "YouTube Shorts" : "YouTube",
      aspect: yt.isShorts ? "vertical" : "landscape",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;

  const host = parsed.hostname.replace(/^(www\.|m\.|web\.|mobile\.)/, "").toLowerCase();
  const pathParts = parsed.pathname.split("/").filter(Boolean);

  // Facebook Video / Watch / Reel
  if (host === "facebook.com" || host === "fb.watch") {
    const isReel =
      parsed.pathname.includes("/reel/") || parsed.pathname.includes("/share/r/");
    return {
      mode: "iframe",
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(parsed.toString())}&show_text=false&width=734`,
      originalUrl: parsed.toString(),
      platform: isReel ? "Facebook Reel" : "Facebook Vidéo",
      aspect: isReel ? "vertical" : "landscape",
    };
  }

  // TikTok
  if (host === "tiktok.com") {
    const idMatch =
      parsed.pathname.match(/\/(?:video|v|embed\/v2|player\/v1)\/(\d+)/) ??
      parsed.pathname.match(/\/(\d{15,25})/);
    if (idMatch?.[1]) {
      return {
        mode: "iframe",
        embedUrl: `https://www.tiktok.com/player/v1/${idMatch[1]}?music_info=1&description=1`,
        originalUrl: parsed.toString(),
        platform: "TikTok",
        aspect: "vertical",
      };
    }
  }

  // Instagram Reel / Post / TV
  if (host === "instagram.com") {
    const kind = pathParts[0]?.toLowerCase();
    const code = pathParts[1];
    if ((kind === "reel" || kind === "reels" || kind === "p" || kind === "tv") && code) {
      const normalizedKind = kind === "reels" ? "reel" : kind;
      return {
        mode: "iframe",
        embedUrl: `https://www.instagram.com/${normalizedKind}/${encodeURIComponent(code)}/embed`,
        originalUrl: parsed.toString(),
        platform: normalizedKind === "reel" ? "Instagram Reel" : "Instagram",
        aspect: normalizedKind === "p" ? "card" : "vertical",
      };
    }
  }

  // X / Twitter
  if (host === "x.com" || host === "twitter.com") {
    const statusMatch = parsed.pathname.match(/\/status\/(\d+)/);
    if (statusMatch?.[1]) {
      return {
        mode: "iframe",
        embedUrl: `https://platform.twitter.com/embed/Tweet.html?id=${statusMatch[1]}&lang=fr&dnt=true`,
        originalUrl: parsed.toString(),
        platform: "X (Twitter)",
        aspect: "card",
      };
    }
  }

  // Vimeo
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const vimeoMatch = parsed.pathname.match(/\/(?:video\/)?(\d+)/);
    if (vimeoMatch?.[1]) {
      return {
        mode: "iframe",
        embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
        originalUrl: parsed.toString(),
        platform: "Vimeo",
        aspect: "landscape",
      };
    }
  }

  // Dailymotion
  if (host === "dailymotion.com" || host === "dai.ly") {
    const id =
      host === "dai.ly"
        ? pathParts[0]
        : pathParts[0] === "video"
          ? pathParts[1]
          : pathParts[0] === "embed" && pathParts[1] === "video"
            ? pathParts[2]
            : null;
    if (id && /^[A-Za-z0-9]+$/.test(id)) {
      return {
        mode: "iframe",
        embedUrl: `https://www.dailymotion.com/embed/video/${id}`,
        originalUrl: parsed.toString(),
        platform: "Dailymotion",
        aspect: "landscape",
      };
    }
  }

  // Telegram public post
  if (host === "t.me" && pathParts.length >= 2 && /^\d+$/.test(pathParts[1])) {
    return {
      mode: "iframe",
      embedUrl: `https://t.me/${encodeURIComponent(pathParts[0])}/${pathParts[1]}?embed=1`,
      originalUrl: parsed.toString(),
      platform: "Telegram",
      aspect: "card",
    };
  }

  // LinkedIn post
  if (host === "linkedin.com") {
    const urnMatch = parsed.pathname.match(/(urn:li:(?:activity|ugcPost):\d+)/);
    const activityMatch = parsed.pathname.match(/activity-(\d+)/);
    const urn = urnMatch?.[1] ?? (activityMatch?.[1] ? `urn:li:activity:${activityMatch[1]}` : null);
    if (urn) {
      return {
        mode: "iframe",
        embedUrl: `https://www.linkedin.com/embed/feed/update/${urn}`,
        originalUrl: parsed.toString(),
        platform: "LinkedIn",
        aspect: "card",
      };
    }
  }

  return {
    mode: "external",
    originalUrl: parsed.toString(),
    platform: parsed.hostname,
  };
}

export function parseAudioSource(rawInput: string): ParsedAudioEmbed | null {
  const trimmed = (rawInput || "").trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("/api/media/") || /^data:audio\//i.test(trimmed)) {
    return {
      mode: "audio-file",
      src: trimmed,
      formatLabel: "Audio HD ZEINI CANAL INFO",
    };
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "soundcloud.com" || host === "w.soundcloud.com") {
      const embedUrl =
        host === "w.soundcloud.com"
          ? parsed.toString()
          : `https://w.soundcloud.com/player/?url=${encodeURIComponent(parsed.toString())}&color=%23029BE0`;
      return { mode: "iframe", embedUrl, platform: "SoundCloud", height: 166 };
    }
    if (host === "open.spotify.com") {
      const parts = parsed.pathname.split("/").filter(Boolean);
      const idx = parts[0]?.startsWith("intl-") ? 1 : 0;
      const kind = parts[idx];
      const id = parts[idx + 1];
      if ((kind === "episode" || kind === "show" || kind === "track") && id) {
        return {
          mode: "iframe",
          embedUrl: `https://open.spotify.com/embed/${kind}/${encodeURIComponent(id)}`,
          platform: "Spotify",
          height: 152,
        };
      }
    }

    const ext = (parsed.pathname.split(".").pop() || "").toUpperCase();
    return {
      mode: "audio-file",
      src: parsed.toString(),
      formatLabel: ext && ext.length <= 5 ? `Audio ${ext}` : "Flux Audio",
    };
  } catch {
    return null;
  }
}
