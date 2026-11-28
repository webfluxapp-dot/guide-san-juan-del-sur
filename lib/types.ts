import type { I18n, Locale, Section } from './i18n';

export type MediaSnap = {
  id: string;
  kind: 'image' | 'video' | 'pdf' | 'captions';
  w?: number | null;
  h?: number | null;
  src: Record<string, string>; // {"480":url,"960":url,"1600":url} o {"file":url}
  alt: I18n;
  caption?: I18n;
  poster?: string | null;
  captions?: { src: string; lang: string } | null;
};

export type ItemSnap = {
  id: string;
  kind: 'room' | 'dish' | 'experience' | 'product';
  category_id: string | null;
  name: I18n;
  description: I18n;
  price: number | null;
  currency: string;
  unit: string | null;
  occupancy: I18n;
  attributes: Record<string, any>;
  available: boolean;
  media: MediaSnap[];
};

export type ReviewSnap = { id: string; body: string; lang: string; date: string; author: string; provenance: string; rating: number | null; provided_by_business: boolean };

export type BusinessSnap = {
  id: string;
  name: string;
  slugs: I18n;
  locales: Locale[];
  sections: Section[];
  categories: { key: string; section: Section; name: I18n }[];
  zone: { key: string; name: I18n } | null;
  summary: I18n; story: I18n; address: I18n; season_exceptions: I18n; accessibility: I18n;
  location_confirmed: boolean; lat: number | null; lng: number | null;
  map_url: string | null; website: string | null;
  services: string[]; payment_methods: string[];
  details: Record<string, any>;
  hours: { day: number; opens: string | null; closes: string | null; closed: boolean }[];
  menu_pdf: MediaSnap | null;
  cover: MediaSnap | null;
  media: MediaSnap[];
  menu_categories: { id: string; name: I18n }[];
  items: ItemSnap[];
  reviews: ReviewSnap[];
  rating: { avg: number; count: number } | null;
  price_hint: { usd: number; unit: string | null } | null;
  seo_title: I18n; seo_description: I18n;
  first_published_at: string;
  updated_at: string;
};

export type PostSnap = {
  id: string;
  kind: string;
  slugs: I18n;
  locales: Locale[];
  title: I18n; description: I18n; body: I18n;
  author: string;
  published_on: string;
  event_start: string | null; event_end: string | null;
  commercial_cta: boolean;
  cover: MediaSnap | null;
  media: MediaSnap[];
  updated_at: string;
};

export type PublicBusinessRow = {
  id: string; slugs: I18n; locales: Locale[]; sections: Section[]; categories: string[]; zone_key: string | null;
  name: string; price_from_usd: number | null; first_published_at: string; updated_at: string; data: BusinessSnap;
};
export type PublicPostRow = {
  id: string; slugs: I18n; locales: Locale[]; kind: string; published_on: string; event_start: string | null; event_end: string | null;
  business_ids: string[]; updated_at: string; data: PostSnap;
};

export type Zone = { key: string; sort: number; name: I18n; description: I18n; image: string | null; image_alt: I18n };
export type Category = { key: string; section: Section; sort: number; name: I18n };
export type GuideSection = { key: string; sort: number; title: I18n; body: I18n; link_section: string | null; link_zone: string | null; image: string | null; image_alt: I18n; updated_at: string };
export type PriceRef = {
  id: string; sort: number; label: I18n; provider: string; amount_usd: number | null; is_from: boolean; approx: boolean;
  original_amount: number | null; original_currency: string | null; rate: number | null; rate_source_id: string | null;
  unit: I18n; note: I18n; source_id: string | null; reviewed_on: string;
};
export type Source = { id: string; topic: string; label: string; url: string; checked_on: string; note: string | null };
