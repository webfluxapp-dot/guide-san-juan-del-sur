// Lógica pura y sin dependencias (probada en lib/core.test.ts).

/** Única configuración de contacto comercial: todas las consultas llegan a Guide. */
export const CONTACT = {
  display: '+505 5767 3585',
  wa: 'https://wa.me/50557673585',
  tel: 'tel:+50557673585',
} as const;

/** Enlace de WhatsApp con el mensaje codificado (espacios, saltos, tildes, signos). */
/** Con `to` (solo dígitos, con código de país) va al WhatsApp de ese negocio; sin él, a la central. */
export const waLink = (message: string, to?: string) => `${to && /^\d{8,15}$/.test(to) ? `https://wa.me/${to}` : CONTACT.wa}?text=${encodeURIComponent(message)}`;

export type Season = { enabled: boolean; start: string; end: string };
/** America/Managua es UTC-6 todo el año (sin horario de verano). La fecha de fin incluye todo ese día. */
export function seasonActive(s: Season | null | undefined, now: Date = new Date()): boolean {
  if (!s?.enabled || !s.start || !s.end) return false;
  const start = Date.parse(`${s.start}T00:00:00-06:00`);
  const endExclusive = Date.parse(`${s.end}T00:00:00-06:00`) + 86_400_000;
  const t = now.getTime();
  return t >= start && t < endExclusive;
}

/** Precio comparable en USD; EUR no se convierte (sin tasa guardada), así que no es comparable. */
export function toUsd(price: number | null | undefined, currency: string, nioPerUsd: number): number | null {
  if (price == null) return null;
  if (currency === 'USD') return price;
  if (currency === 'NIO' && nioPerUsd > 0) return Math.round((price / nioPerUsd) * 100) / 100;
  return null;
}

const SYMBOL: Record<string, string> = { USD: 'US$', NIO: 'C$', EUR: '€' };
const money = (n: number, cur: string) => `${SYMBOL[cur] ?? cur + ' '}${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** Precio visible: en USD; si la carta está en córdobas se muestra también el original; el euro conserva su símbolo. */
export function priceParts(price: number | null | undefined, currency: string, nioPerUsd: number) {
  if (price == null) return null;
  if (currency === 'NIO') {
    const usd = toUsd(price, 'NIO', nioPerUsd);
    return { main: usd != null ? money(usd, 'USD') : money(price, 'NIO'), approx: usd != null, original: money(price, 'NIO') };
  }
  return { main: money(price, currency), approx: false, original: null as string | null };
}

/** Minúsculas sin tildes, para buscar «cafe» y encontrar «Café». */
export const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const slugify = (s: string) =>
  normalize(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
