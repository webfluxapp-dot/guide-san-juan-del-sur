import Link from 'next/link';
import { dict, fill, fmtDate, fmtNum, path, tr, type Locale, type Section } from '@/lib/i18n';
import { priceParts } from '@/lib/core';
import type { MediaSnap, PriceRef, PublicBusinessRow, Source } from '@/lib/types';

// ───────── Imágenes ─────────
const STATIC: Record<string, { w: number; h: number; files: [number, number][] }> = {
  '/img/portada-cristo': { w: 1600, h: 933, files: [[800, 800], [1600, 1600]] },
  '/img/bahia-pueblo': { w: 1600, h: 1068, files: [[800, 800], [1600, 1600]] },
  '/img/surf': { w: 1600, h: 1066, files: [[800, 800], [1600, 1600]] },
  '/img/capilla-mirador': { w: 1600, h: 1200, files: [[800, 800], [1600, 1600]] },
  '/img/costa-norte': { w: 800, h: 600, files: [[800, 800]] },
  '/img/tortuga-la-flor': { w: 708, h: 466, files: [[800, 708]] },
  '/img/bahia-panoramica': { w: 696, h: 240, files: [[800, 696]] },
};

/** Foto del destino servida desde /public (nunca se usa como foto de un negocio). */
export function DestImg({ base, alt, sizes = '100vw', className, priority }: { base: string; alt: string; sizes?: string; className?: string; priority?: boolean }) {
  const s = STATIC[base];
  if (!s) return null;
  return (
    <img
      className={className}
      src={`${base}-${s.files.at(-1)![0]}.webp`}
      srcSet={s.files.map(([f, w]) => `${base}-${f}.webp ${w}w`).join(', ')}
      sizes={sizes}
      width={s.w}
      height={s.h}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
    />
  );
}

export function MediaImg({ m, locale, sizes = '(max-width: 700px) 100vw, 50vw', className, eager }: { m: MediaSnap; locale: Locale; sizes?: string; className?: string; eager?: boolean }) {
  const entries = Object.entries(m.src).filter(([k]) => /^\d+$/.test(k)).sort((a, b) => Number(a[0]) - Number(b[0]));
  if (!entries.length) return null;
  return (
    <img
      className={className}
      src={entries.at(-1)![1]}
      srcSet={entries.map(([w, u]) => `${u} ${w}w`).join(', ')}
      sizes={sizes}
      width={m.w ?? 1600}
      height={m.h ?? 1067}
      alt={tr(m.alt, locale) || tr(m.alt, 'es')}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
    />
  );
}

/** Video solo se descarga al reproducir (preload="none"), con póster, controles y subtítulos si existen. */
export function MediaVideo({ m, locale }: { m: MediaSnap; locale: Locale }) {
  const d = dict(locale);
  return (
    <figure className="video">
      <video controls preload="none" playsInline poster={m.poster ?? undefined} width={m.w ?? 1280} height={m.h ?? 720} aria-label={tr(m.alt, locale) || d.ui.video}>
        <source src={m.src.file} />
        {m.captions && <track kind="subtitles" src={m.captions.src} srcLang={m.captions.lang} label={d.ui.subtitles} default />}
      </video>
      {tr(m.caption, locale) && <figcaption>{tr(m.caption, locale)}</figcaption>}
    </figure>
  );
}

// ───────── Íconos simples ─────────
export const Icon = ({ name }: { name: Section | 'pin' | 'phone' | 'wa' }) => {
  const p: Record<string, string> = {
    hotels: 'M3 18v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7M3 14h18M7 9V6h4v3M3 18v2M21 18v2',
    restaurants: 'M7 3v8a2 2 0 0 0 2 2v8M5 3v5M9 3v5M17 3c-2 2-2 6 0 8v10',
    recreation: 'M2 16c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 20c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M14 4a6 6 0 0 0-6 7',
    shops: 'M5 8h14l-1 12H6L5 8ZM9 8V6a3 3 0 0 1 6 0v2',
    pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Zm0-8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
    phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
    wa: 'M4 20l1.3-4A8 8 0 1 1 8 18.7L4 20Z',
  };
  return (
    <svg className="icon" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={p[name]} />
    </svg>
  );
};

// ───────── Migas de pan (visibles + JSON-LD) ─────────
export type Crumb = { name: string; href: string };
export function Crumbs({ items, siteUrl }: { items: Crumb[]; siteUrl: string }) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="crumbs">
        <ol>
          {items.map((c, i) => (
            <li key={c.href}>{i < items.length - 1 ? <Link href={c.href}>{c.name}</Link> : <span aria-current="page">{c.name}</span>}</li>
          ))}
        </ol>
      </nav>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: siteUrl + c.href })) }} />
    </>
  );
}

export const JsonLd = ({ data }: { data: object }) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
);

// ───────── Precio ─────────
export function Price({ price, currency, unit, locale, rate, from }: { price: number | null; currency: string; unit?: string | null; locale: Locale; rate: number; from?: boolean }) {
  const d = dict(locale);
  const p = priceParts(price, currency, rate);
  if (!p) return <span className="price muted">{d.ui.consultPrice}</span>;
  const u = unit ? d.units[unit] : '';
  return (
    <span className="price">
      {from && <>{d.ui.from} </>}
      {p.approx && <>{d.ui.approx} </>}
      <strong>{p.main}</strong>
      {u && <> {u}</>}
      {p.original && <span className="muted"> ({d.ui.originalPrice}: {p.original})</span>}
    </span>
  );
}

// ───────── Tarjeta de negocio ─────────
const NEW_DAYS = 30;
export function isNew(firstPublishedAt: string) {
  return Date.now() - Date.parse(firstPublishedAt) < NEW_DAYS * 86_400_000;
}

export function BusinessCard({ row, locale, rate }: { row: PublicBusinessRow; locale: Locale; rate: number }) {
  const d = dict(locale);
  const b = row.data;
  const translated = row.locales.includes(locale);
  const href = translated ? path(locale, 'business', row.slugs[locale]) : path('es', 'business', row.slugs.es);
  const cat = b.categories[0];
  // Dato útil según rubro; si falta, se omite.
  let useful: React.ReactNode = null;
  if (b.sections.includes('hotels') && b.price_hint) useful = <Price price={b.price_hint.usd} currency="USD" unit={b.price_hint.unit} locale={locale} rate={rate} from />;
  else if (b.sections.includes('restaurants') && tr(b.details.cuisine, locale)) useful = <span>{tr(b.details.cuisine, locale)}</span>;
  else if (b.sections.includes('recreation') && b.price_hint) useful = <Price price={b.price_hint.usd} currency="USD" unit={b.price_hint.unit} locale={locale} rate={rate} from />;
  else if (b.price_hint) useful = <Price price={b.price_hint.usd} currency="USD" unit={b.price_hint.unit} locale={locale} rate={rate} from />;
  return (
    <article className="card">
      <Link href={href} className="card-link" hrefLang={translated ? locale : 'es'}>
        <div className="card-media">
          {b.cover ? <MediaImg m={b.cover} locale={locale} sizes="(max-width: 600px) 100vw, 33vw" /> : <div className="card-ph" aria-hidden="true"><Icon name={b.sections[0] ?? 'hotels'} /></div>}
          {isNew(row.first_published_at) && <span className="badge new">{d.ui.newBadge}</span>}
        </div>
        <div className="card-body">
          <h3>{b.name}</h3>
          <p className="meta">
            {cat && tr(cat.name, locale)}
            {b.zone && <> · {tr(b.zone.name, locale)}</>}
          </p>
          {useful && <p className="useful">{useful}</p>}
          {!translated && <span className="badge lang" lang={locale}>{d.ui.spanishBadge}</span>}
        </div>
      </Link>
    </article>
  );
}

// ───────── Emergencias (visible sin sesión) ─────────
export function EmergencyCard({ locale, e, sources }: { locale: Locale; e: { police: string; ambulance: string; source_id: string; checked_on: string }; sources?: Source[] }) {
  const d = dict(locale);
  const src = sources?.find((s) => s.id === e.source_id);
  return (
    <section className="emergency" aria-labelledby="emg-title">
      <h2 id="emg-title">{d.ui.emergencyTitle}</h2>
      <ul>
        <li><a href={`tel:${e.police}`}>{d.ui.police} <strong>{e.police}</strong></a></li>
        <li><a href={`tel:${e.ambulance}`}>{d.ui.ambulance} <strong>{e.ambulance}</strong></a></li>
      </ul>
      <p className="small">{d.ui.emergencyNote}</p>
      <p className="small muted">
        {d.ui.source}: {src ? <a href={src.url} rel="noopener" target="_blank">{src.label}</a> : 'U.S. Department of State'} · {fill(d.ui.checked, { date: fmtDate(e.checked_on, locale) })}
      </p>
    </section>
  );
}

// ───────── ¿Cuánto cuesta? ─────────
export function PriceModule({ locale, refs, sources, rate }: { locale: Locale; refs: PriceRef[]; sources: Source[]; rate: { nio_per_usd: number; source_id: string; date: string } }) {
  const d = dict(locale);
  const src = (id: string | null) => sources.find((s) => s.id === id);
  return (
    <section className="prices" aria-labelledby="howmuch">
      <h3 id="howmuch">{d.ui.howMuch}</h3>
      <ul>
        {refs.map((r) => {
          const s = src(r.source_id);
          const rs = src(r.rate_source_id);
          return (
            <li key={r.id}>
              <div className="row">
                <span className="label">{tr(r.label, locale)}</span>
                <span className="amount">
                  {r.amount_usd == null ? (
                    <span className="muted">{tr(r.note, locale) || d.ui.consultPrice}</span>
                  ) : (
                    <>
                      {r.is_from && <>{d.ui.from} </>}
                      {r.approx && <>{d.ui.approx} </>}
                      <strong>US${fmtNum(Number(r.amount_usd), locale)}</strong> {tr(r.unit, locale)}
                    </>
                  )}
                </span>
              </div>
              <p className="small muted">
                {r.original_amount != null && r.original_currency === 'NIO' && (
                  <>C${fmtNum(Number(r.original_amount), locale)} · {fill(d.ui.conversion, { rate: fmtNum(Number(r.rate ?? rate.nio_per_usd), locale, 4), source: rs?.label ?? 'BCN' })} </>
                )}
                {r.amount_usd != null && tr(r.note, locale) && <>{tr(r.note, locale)} </>}
                {d.ui.source}: {s ? <a href={s.url} target="_blank" rel="noopener">{r.provider}</a> : r.provider} · {fill(d.ui.reviewedOn, { date: fmtDate(r.reviewed_on, locale) })}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="small">{d.ui.priceDisclaimer}</p>
    </section>
  );
}

export const Paragraphs = ({ text, lang }: { text: string; lang?: string }) => (
  <>{text.split(/\n{2,}/).map((p, i) => <p key={i} lang={lang}>{p}</p>)}</>
);

/** Cuerpo de publicación: «## Subtítulo» y párrafos. */
export const RichBody = ({ text }: { text: string }) => (
  <>
    {text.split(/\n{2,}/).map((blk, i) =>
      blk.startsWith('## ') ? <h2 key={i}>{blk.slice(3)}</h2> : blk.startsWith('### ') ? <h3 key={i}>{blk.slice(4)}</h3> : <p key={i}>{blk}</p>,
    )}
  </>
);
