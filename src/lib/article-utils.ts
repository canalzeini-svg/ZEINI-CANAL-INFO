const MAX_INLINE_IMAGE_CHARS = 2_000_000;

export function normalizeParagraphs(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => String(item ?? "").trim())
      .filter(Boolean);
  }
  if (typeof raw === "string") {
    return raw
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);
  }
  return [];
}

export function normalizeTags(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((tag) => String(tag ?? "").trim().replace(/^#+/, ""))
      .filter(Boolean);
  }
  if (typeof raw === "string") {
    return raw
      .split(",")
      .map((tag) => tag.trim().replace(/^#+/, ""))
      .filter(Boolean);
  }
  return [];
}

export function isValidArticleImage(image: string): boolean {
  if (!image || image.length > MAX_INLINE_IMAGE_CHARS) return false;
  return (
    /^https?:\/\/\S+/i.test(image) ||
    image.startsWith("/") ||
    /^data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+$/i.test(image)
  );
}

export function isArticleImageTooLarge(image: string): boolean {
  return image.length > MAX_INLINE_IMAGE_CHARS;
}

export function normalizeImageFit(raw: unknown): "cover" | "contain" | "natural" {
  const val = String(raw ?? "").trim();
  if (val === "contain" || val === "natural") return val;
  return "cover";
}

export function normalizeArticleStatus(raw: unknown): "published" | "pending" | "archived" {
  const val = String(raw ?? "").trim();
  if (val === "pending" || val === "archived") return val;
  return "published";
}

export function computeReadTime(subtitle: string, paragraphs: string[]): string {
  const words = `${subtitle} ${paragraphs.join(" ")}`
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 190));
  return `${minutes} min de lecture`;
}
