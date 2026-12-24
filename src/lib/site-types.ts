export type ArticleTypeRow = {
  id: number;
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  sortOrder: number;
};

export type ImageFitMode = "cover" | "contain" | "natural";

export type ArticleRow = {
  id: string;
  title: string;
  subtitle: string;
  rubric: string;
  author: string;
  location: string;
  publishedAt: string;
  publishedOrder?: number;
  readTime: string;
  featured: boolean;
  image: string;
  imageCaption: string;
  imageFit?: string;
  videoUrl?: string;
  videoTitle?: string;
  audioUrl?: string;
  audioTitle?: string;
  status?: string; // "published" | "pending" | "archived"
  content: string[];
  tags: string[];
  typeId: number | null;
  views: number;
};

export type SocialLinks = {
  facebook?: string;
  youtube?: string;
  tiktok?: string;
  instagram?: string;
  x?: string;
  telegram?: string;
  whatsapp?: string;
  linkedin?: string;
};

export type RadioConfig = {
  stationName?: string;
  frequency?: string;
  streamUrl?: string;
  presenter?: string;
  accessNote?: string;
};

export type BroadcastRow = {
  id: string;
  title: string;
  showName: string;
  duration: string;
  publishedAt: string;
  isLive: boolean;
  viewers: string;
  presenter: string;
  rubric: string;
  thumbnail: string;
  videoUrl?: string;
  audioUrl?: string;
  summary: string;
  keyPoints: string[];
};

export type AudioRow = {
  id: string;
  title: string;
  rubric: string;
  speaker: string;
  duration: string;
  publishedAt: string;
  audioUrl: string;
  coverImage: string;
  description: string;
  isRadioLive: boolean;
  sortOrder: number;
};

export type TickerRow = {
  id: number;
  badge: string;
  urgent: boolean;
  text: string;
};

export type ScheduleRow = {
  id: number;
  timeLabel: string;
  title: string;
  description: string;
};

export type SiteData = {
  articles: ArticleRow[];
  broadcasts: BroadcastRow[];
  audios?: AudioRow[];
  ticker: TickerRow[];
  schedule: ScheduleRow[];
  types: ArticleTypeRow[];
  listeners: number;
  subscriberCount: number;
  radioOnAir?: boolean;
  onAir?: boolean;
  demoReset?: boolean;
  socialLinks?: SocialLinks;
  radioConfig?: RadioConfig;
};

export const RUBRICS = [
  "Tout",
  "À la Une",
  "Actualité locale",
  "Actualité régionale",
  "Actualité nationale",
  "Actualité internationale",
  "Société",
  "Politique",
  "Économie",
  "Éducation",
  "Culture",
  "Sécurité",
  "Environnement",
  "Développement",
];
