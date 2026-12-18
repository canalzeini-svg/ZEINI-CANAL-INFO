export type ArticleTypeRow = {
  id: number;
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  sortOrder: number;
};

export type ArticleRow = {
  id: string;
  title: string;
  subtitle: string;
  rubric: string;
  author: string;
  location: string;
  publishedAt: string;
  readTime: string;
  featured: boolean;
  image: string;
  imageCaption: string;
  content: string[];
  tags: string[];
  typeId: number | null;
  views: number;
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
  summary: string;
  keyPoints: string[];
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
  ticker: TickerRow[];
  schedule: ScheduleRow[];
  types: ArticleTypeRow[];
  listeners: number;
  subscriberCount: number;
  radioOnAir?: boolean;
  onAir?: boolean;
};

export const RUBRICS = [
  "Tout",
  "Sahara & Sahel",
  "Société & Nation",
  "Culture & Tifinagh",
  "Économie & Eau",
  "Diaspora & Jeunesse",
];
