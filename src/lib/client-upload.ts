import { CHUNK_RAW_BYTES, inferMimeTypeFromName } from "@/lib/media-embed";

export type UploadResult = {
  id: string;
  url: string;
  mimeType: string;
  fileName: string;
  byteSize: number;
  width?: number;
  height?: number;
  durationSec?: number;
};

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

function probeImageDimensions(file: File): Promise<{ width?: number; height?: number }> {
  return new Promise((resolve) => {
    if (!file.type.startsWith("image/") && !/\.(jpg|jpeg|png|webp|avif|gif|svg|bmp|ico)$/i.test(file.name)) {
      resolve({});
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({
        width: img.naturalWidth || undefined,
        height: img.naturalHeight || undefined,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({});
    };
    img.src = url;
  });
}

function probeMediaDuration(
  file: File,
  kind: "audio" | "video",
): Promise<{ durationSec?: number; width?: number; height?: number }> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") {
      resolve({});
      return;
    }
    const url = URL.createObjectURL(file);
    const el = document.createElement(kind);
    el.preload = "metadata";
    const cleanup = () => {
      URL.revokeObjectURL(url);
      el.removeAttribute("src");
    };
    const timer = setTimeout(() => {
      cleanup();
      resolve({});
    }, 4000);

    el.onloadedmetadata = () => {
      clearTimeout(timer);
      const durationSec = Number.isFinite(el.duration) ? Math.round(el.duration) : undefined;
      const width = kind === "video" ? (el as HTMLVideoElement).videoWidth || undefined : undefined;
      const height = kind === "video" ? (el as HTMLVideoElement).videoHeight || undefined : undefined;
      cleanup();
      resolve({ durationSec, width, height });
    };
    el.onerror = () => {
      clearTimeout(timer);
      cleanup();
      resolve({});
    };
    el.src = url;
  });
}

export function formatDurationLabel(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return "";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

/**
 * Téléverse n'importe quel fichier image (toutes dimensions & versions),
 * audio (MP3, MP4/M4A, WAV/WAVE, OGG, AAC, FLAC…) ou vidéo (MP4, WebM, MOV…)
 * par blocs de 384 Ko vers Cloudflare D1 et retourne son URL `/api/media/<id>`.
 */
export async function uploadMediaFileToSite(
  file: File,
  kind: "image" | "audio" | "video",
  onProgress?: (percent: number) => void,
  extra?: { title?: string; caption?: string },
): Promise<UploadResult> {
  const mimeType = inferMimeTypeFromName(file.name, file.type, kind);
  const meta: { width?: number; height?: number; durationSec?: number } =
    kind === "image" ? await probeImageDimensions(file) : await probeMediaDuration(file, kind);

  const totalBytes = file.size;
  if (totalBytes <= 0) {
    throw new Error("Le fichier sélectionné est vide.");
  }

  const chunkCount = Math.max(1, Math.ceil(totalBytes / CHUNK_RAW_BYTES));
  onProgress?.(5);

  const initRes = await fetch("/api/admin/media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      kind,
      fileName: file.name,
      title: extra?.title ?? "",
      caption: extra?.caption ?? "",
      mimeType,
      byteSize: totalBytes,
      chunkCount,
      width: meta.width ?? null,
      height: meta.height ?? null,
      durationSec: meta.durationSec ?? null,
    }),
  });
  const initData = (await initRes.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
    id?: string;
    url?: string;
    mimeType?: string;
  } | null;

  if (!initRes.ok || !initData?.ok || !initData.id || !initData.url) {
    throw new Error(initData?.error ?? `Échec de l'initialisation du média (HTTP ${initRes.status}).`);
  }

  for (let idx = 0; idx < chunkCount; idx += 1) {
    const start = idx * CHUNK_RAW_BYTES;
    const end = Math.min(totalBytes, start + CHUNK_RAW_BYTES);
    const slice = await file.slice(start, end).arrayBuffer();
    const dataB64 = arrayBufferToBase64(slice);

    const chunkRes = await fetch("/api/admin/media", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mediaId: initData.id,
        chunkIndex: idx,
        dataB64,
      }),
    });
    const chunkData = (await chunkRes.json().catch(() => null)) as {
      ok?: boolean;
      error?: string;
    } | null;
    if (!chunkRes.ok || !chunkData?.ok) {
      throw new Error(
        chunkData?.error ?? `Échec de l'envoi du bloc ${idx + 1}/${chunkCount}.`,
      );
    }
    const pct = Math.min(99, Math.round(10 + ((idx + 1) / chunkCount) * 90));
    onProgress?.(pct);
  }

  onProgress?.(100);
  return {
    id: initData.id,
    url: initData.url,
    mimeType: initData.mimeType ?? mimeType,
    fileName: file.name,
    byteSize: totalBytes,
    width: meta.width,
    height: meta.height,
    durationSec: meta.durationSec,
  };
}

export async function resolveSocialVideoUrl(rawUrl: string): Promise<string> {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (
      host === "vm.tiktok.com" ||
      host === "vt.tiktok.com" ||
      host === "fb.watch" ||
      (host.includes("facebook.com") && parsed.pathname.startsWith("/share/"))
    ) {
      const res = await fetch("/api/admin/resolve-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = (await res.json().catch(() => null)) as { resolvedUrl?: string } | null;
      if (data?.resolvedUrl) return data.resolvedUrl;
    }
  } catch {
    /* ignore */
  }
  return trimmed;
}
