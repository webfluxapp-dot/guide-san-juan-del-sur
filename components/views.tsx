import Link from 'next/link';
import { JoinForm } from './client';
import { BusinessCard, Crumbs, DestImg, EmergencyCard, MediaImg, Paragraphs, PriceModule } from './ui';
import { normalize } from '@/lib/core';
import { attempt, getCategories, getGuide, getPriceRefs, getSettings, getSources, getZones, listBusinesses, listPosts, listReels } from '@/lib/data';
import Reels from './Reels';
import { publicDb, SITE_URL } from '@/lib/db';
import { dict, FEED, fill, fmtDate, path, SECTIONS, tr, type Locale, type Section } from '@/lib/i18n';
import type { PublicPostRow } from '@/lib/types';

export type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const num = (v?: string) => (v && !Number.isNaN(Number(v)) && Number(v) >= 0 ? Number(v) : undefined);
const home = (l: Locale) => ({ name: dict(l).nav.home, href: path(l) });

const ConnError = ({ l, retry }: { l: Locale; retry: string }) => (
  <p className="notice error" role="alert">{dict(l).ui.connError} <a href={retry}>{dict(l).ui.retry}</a></p>
);

// ───────── Categoría ─────────
export async function SectionView({ l, section, sp }: { l: Locale; section: Section; sp: SP }) {
  const d = dict(l);
  const f = { q: one(sp.q), zone: one(sp.zone), type: one(sp.type), min: num(one(sp.min)), max: num(one(sp.max)) };
  const base = path(l, section);
  const [all, cats, zones, settings] = await Promise.all([attempt(() => listBusinesses({ section })), attempt(getCategories), attempt(getZones), attempt(getSettings)]);
  const rate = settings.data?.rate.nio_per_usd ?? 36.6243;
  const rows = all.data ?? [];
  const priced = rows.filter((r) => r.price_from_usd != null).length >= 2;
  const nq = f.q ? normalize(f.q) : '';
  // Cada negocio aparece una sola vez aunque tenga varias subcategorías de la misma sección.
  const filtered = rows.filter((r) =>
    (!nq || normalize(r.name).includes(nq)) &&
    (!f.zone || r.zone_key === f.zone) &&
    (!f.type || r.categories.includes(f.type)) &&
    (f.min == null || (r.price_from_usd != null && r.price_from_usd >= f.min)) &&
    (f.max == null || (r.price_from_usd != null && r.price_from_usd <= f.max)),
  );
  const active = Object.values(f).some((v) => v != null && v !== '');
  const subs = (cats.data ?? []).filter((c) => c.section === section);

  return (
    <div className="wrap page">
      <Crumbs siteUrl={SITE_URL} items={[home(l), { name: d.nav[section], href: base }]} />
      <h1>{d.sections[section]}</h1>
      <form className="filters" action={base} method="get" role="search" aria-label={d.ui.filters}>
        <label className="field"><span>{d.ui.fName}</span><input name="q" type="search" defaultValue={f.q} /></label>
        <label className="field"><span>{d.ui.fZone}</span>
          <select name="zone" defaultValue={f.zone ?? ''}>
            <option value="">{d.ui.all}</option>
            {(zones.data ?? []).map((z) => <option key={z.key} value={z.key}>{tr(z.name, l)}</option>)}
          </select>
        </label>
        {subs.length > 1 && (
          <label className="field"><span>{d.ui.fType}</span>
            <select name="type" defaultValue={f.type ?? ''}>
              <option value="">{d.ui.allTypes}</option>
              {subs.map((c) => <option key={c.key} value={c.key}>{tr(c.name, l)}</option>)}
            </select>
          </label>
        )}
        {priced && (
          <>
            <label className="field narrow"><span>{d.ui.fPriceMin}</span><input name="min" type="number" min="0" inputMode="decimal" defaultValue={f.min} /></label>
            <label className="field narrow"><span>{d.ui.fPriceMax}</span><input name="max" type="number" min="0" inputMode="decimal" defaultValue={f.max} /></label>
          </>
        )}
        <div className="filter-actions">
          <button className="btn btn-sea" type="submit">{d.ui.apply}</button>
          {active && <Link href={base} className="btn btn-link">{d.ui.clear}</Link>}
        </div>
      </form>

      {all.error ? (
        <ConnError l={l} retry={base} />
      ) : rows.length === 0 ? (
        <p className="notice">{d.ui.noBusinessesYet}</p>
      ) : filtered.length === 0 ? (
        <div className="notice" role="status">
          <p><strong>{d.ui.noResults}</strong></p>
          <p>{d.ui.noResultsHint}</p>
          <Link href={base} className="btn btn-outline btn-small">{d.ui.clear}</Link>
        </div>
      ) : (
        <>
          <p className="small muted" role="status">{fill(d.ui.results, { n: filtered.length })}</p>
          <div className="grid">{filtered.map((r) => <BusinessCard key={r.id} row={r} locale={l} rate={rate} />)}</div>
        </>
      )}

      <aside className="join-cta slim">
        <p>{d.join.text}</p>
        <Link className="btn btn-sun" href={`${path(l, 'join')}?s=${section}`}>{d.join.cta}</Link>
      </aside>
    </div>
  );
}

// ───────── Zonas ─────────
export async function ZonesView({ l }: { l: Locale }) {
  const d = dict(l);
  const [zones, biz] = await Promise.all([attempt(getZones), attempt(() => listBusinesses())]);
  return (
    <div className="wrap page">
      <Crumbs siteUrl={SITE_URL} items={[home(l), { name: d.nav.zones, href: path(l, 'zones') }]} />
      <h1>{d.nav.zones}</h1>
      {zones.error ? <ConnError l={l} retry={path(l, 'zones')} /> : (
        <div className="zone-cards">
          {(zones.data ?? []).map((z) => {
            const n = (biz.data ?? []).filter((b) => b.zone_key === z.key).length;
            return (
              <article key={z.key} className="zone-card">
                {z.image && <figure><DestImg base={z.image} alt={tr(z.image_alt, l)} sizes="(max-width: 700px) 100vw, 40vw" /><figcaption className="small">{d.ui.destPhoto}</figcaption></figure>}
                <div>
                  <h2><Link href={path(l, 'zones', z.key)}>{tr(z.name, l)}</Link></h2>
                  {tr(z.description, l) && <p>{tr(z.description, l)}</p>}
                  {n > 0 && <p className="small muted">{d.ui.zoneBusinesses}: {n}</p>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export async function ZoneView({ l, zoneKey }: { l: Locale; zoneKey: string }) {
  const d = dict(l);
  const zones = await getZones();
  const z = zones.find((x) => x.key === zoneKey);
  if (!z) return null;
  const [biz, settings] = await Promise.all([attempt(() => listBusinesses({ zone: z.key })), attempt(getSettings)]);
  const rate = settings.data?.rate.nio_per_usd ?? 36.6243;
  return (
    <div className="wrap page">
      <Crumbs siteUrl={SITE_URL} items={[home(l), { name: d.nav.zones, href: path(l, 'zones') }, { name: tr(z.name, l), href: path(l, 'zones', z.key) }]} />
      <h1>{tr(z.name, l)}</h1>
      {z.image && <figure className="wide"><DestImg base={z.image} alt={tr(z.image_alt, l)} /><figcaption className="small">{d.ui.destPhoto}</figcaption></figure>}
      {tr(z.description, l) && <p className="lead">{tr(z.description, l)}</p>}
      <p><Link href={`${path(l, 'guide')}#quedarte`}>{d.ui.moreInGuide}</Link></p>
      <h2>{d.ui.zoneBusinesses}</h2>
      {biz.error ? <ConnError l={l} retry={path(l, 'zones', z.key)} /> : biz.data!.length ? (
        <div className="grid">{biz.data!.map((r) => <BusinessCard key={r.id} row={r} locale={l} rate={rate} />)}</div>
      ) : <p className="notice">{d.ui.noBusinessesYet}</p>}
      <nav className="other-zones" aria-label={d.nav.zones}>
        <ul className="zone-list">{zones.filter((x) => x.key !== z.key).map((x) => <li key={x.key}><Link className="zone-chip" href={path(l, 'zones', x.key)}>{tr(x.name, l)}</Link></li>)}</ul>
      </nav>
    </div>
  );
}

// ───────── Guía del destino ─────────
export async function GuideView({ l }: { l: Locale }) {
  const d = dict(l);
  const [guide, zones, refs, sources, settings] = await Promise.all([attempt(getGuide), attempt(getZones), attempt(getPriceRefs), attempt(getSources), attempt(getSettings)]);
  if (guide.error) return <div className="wrap page"><ConnError l={l} retry={path(l, 'guide')} /></div>;
  const sections = guide.data!.filter((g) => g.key !== 'portada' && tr(g.title, l));
  const zoneName = (k: string | null) => tr(zones.data?.find((z) => z.key === k)?.name, l);
  return (
    <div className="wrap page guide">
      <Crumbs siteUrl={SITE_URL} items={[home(l), { name: d.nav.guide, href: path(l, 'guide') }]} />
      <h1>{d.home.guide}</h1>
      <nav className="toc" aria-label={d.home.guide}>
        <ol>{sections.map((g) => <li key={g.key}><a href={`#${g.key}`}>{tr(g.title, l)}</a></li>)}</ol>
      </nav>
      {sections.map((g) => (
        <section key={g.key} id={g.key} className="guide-section" aria-labelledby={`h-${g.key}`}>
          <h2 id={`h-${g.key}`}>{tr(g.title, l)}</h2>
          {g.image && <figure className="wide"><DestImg base={g.image} alt={tr(g.image_alt, l)} sizes="(max-width: 900px) 100vw, 860px" /><figcaption className="small">{d.ui.destPhoto}</figcaption></figure>}
          {tr(g.body, l) && <Paragraphs text={tr(g.body, l)} />}
          {g.key === 'quedarte' && (
            <div className="zone-cards compact">
              {(zones.data ?? []).map((z) => (
                <article key={z.key} className="zone-card">
                  <div>
                    <h3><Link href={path(l, 'zones', z.key)}>{tr(z.name, l)}</Link></h3>
                    <p>{tr(z.description, l)}</p>
                  </div>
                </article>
              ))}
            </div>
          )}
          {g.key === 'datos' && refs.data && <PriceModule locale={l} refs={refs.data} sources={sources.data ?? []} rate={settings.data?.rate ?? { nio_per_usd: 36.6243, source_id: 'bcn', date: '2026-11-28' }} />}
          {g.key === 'seguridad' && settings.data && <EmergencyCard locale={l} e={settings.data.emergency} sources={sources.data ?? []} />}
          <p className="guide-links-inline">
            {g.link_section && (SECTIONS as readonly string[]).includes(g.link_section) && <Link href={path(l, g.link_section as Section)}>{fill(d.ui.seeSection, { section: d.nav[g.link_section as Section] })} →</Link>}
            {g.link_section === 'zones' && <Link href={path(l, 'zones')}>{fill(d.ui.seeSection, { section: d.nav.zones })} →</Link>}
            {g.link_zone && zoneName(g.link_zone) && <Link href={path(l, 'zones', g.link_zone)}>{fill(d.ui.seeZone, { zone: zoneName(g.link_zone) })} →</Link>}
          </p>
        </section>
      ))}
      {sources.data && (
        <section className="sources small muted" aria-labelledby="src">
          <h2 id="src">{d.ui.source}</h2>
          <ul>{sources.data.map((s) => <li key={s.id}>{s.topic} · <a href={s.url} target="_blank" rel="noopener">{s.label}</a> · {fill(d.ui.checked, { date: fmtDate(s.checked_on, l) })}</li>)}</ul>
        </section>
      )}
    </div>
  );
}

// ───────── Publicaciones ─────────
export function PostCard({ p, l }: { p: PublicPostRow; l: Locale }) {
  const d = dict(l);
  const loc = p.locales.includes(l) ? l : 'es';
  return (
    <article className="card">
      <Link href={path(loc, 'articles', p.slugs[loc])} className="card-link" hrefLang={loc}>
        {p.data.cover && <div className="card-media"><MediaImg m={p.data.cover} locale={loc} sizes="(max-width: 600px) 100vw, 33vw" /></div>}
        <div className="card-body">
          <p className="meta">{d.kinds[p.kind]} · {p.kind === 'event' && p.event_start ? fmtDate(p.event_start, l) : fmtDate(p.published_on, l)}</p>
          <h3>{tr(p.data.title, loc)}</h3>
          {tr(p.data.description, loc) && <p className="small">{tr(p.data.description, loc)}</p>}
          {loc !== l && <span className="badge lang">{d.ui.spanishBadge}</span>}
        </div>
      </Link>
    </article>
  );
}

export async function ArticlesView({ l }: { l: Locale }) {
  const d = dict(l);
  const [events, posts] = await Promise.all([attempt(() => listPosts({ upcomingEvents: true })), attempt(() => listPosts())]);
  const now = Date.now();
  const list = (posts.data ?? []).filter((p) => p.kind !== 'event' || (p.event_end && Date.parse(p.event_end) >= now));
  return (
    <div className="wrap page">
      <Crumbs siteUrl={SITE_URL} items={[home(l), { name: d.nav.articles, href: path(l, 'articles') }]} />
      <h1>{d.home.posts}</h1>
      {posts.error ? <ConnError l={l} retry={path(l, 'articles')} /> : (
        <>
          {events.data && events.data.length > 0 && (
            <section aria-labelledby="ev"><h2 id="ev">{d.home.events}</h2><div className="grid">{events.data.map((p) => <PostCard key={p.id} p={p} l={l} />)}</div></section>
          )}
          {list.filter((p) => p.kind !== 'event').length ? (
            <div className="grid">{list.filter((p) => p.kind !== 'event').map((p) => <PostCard key={p.id} p={p} l={l} />)}</div>
          ) : !events.data?.length && <p className="notice">{d.ui.noBusinessesYet}</p>}
        </>
      )}
    </div>
  );
}

// ───────── Novedades: noticias y eventos ─────────
export async function NewsView({ l }: { l: Locale }) {
  const d = dict(l), t = FEED[l];
  const posts = await attempt(() => listPosts());
  const now = Date.now();
  const list = (posts.data ?? []).filter((p) => p.kind === 'news' || (p.kind === 'event' && (!p.event_end || Date.parse(p.event_end) >= now)));
  return (
    <div className="wrap page">
      <Crumbs siteUrl={SITE_URL} items={[home(l), { name: t.news, href: path(l, 'news') }]} />
      <h1>{t.news}</h1>
      {posts.error ? <ConnError l={l} retry={path(l, 'news')} /> : list.length ? (
        <div className="grid">{list.map((p) => <PostCard key={p.id} p={p} l={l} />)}</div>
      ) : (
        <p className="notice">{t.newsEmpty} <Link href={path(l, 'reels')}>{t.reels} →</Link></p>
      )}
    </div>
  );
}

// ───────── Reels ─────────
export async function ReelsView({ l }: { l: Locale }) {
  const t = FEED[l];
  const reels = await attempt(() => listReels(l));
  return (
    <div className="reels-page">
      <div className="wrap reels-head"><h1>{t.reels}</h1><p>{t.reelsIntro}</p></div>
      {reels.error ? <div className="wrap"><ConnError l={l} retry={path(l, 'reels')} /></div> : <Reels reels={reels.data} l={l} siteUrl={SITE_URL} />}
    </div>
  );
}

// ───────── Incorporación ─────────
export async function JoinView({ l, sp }: { l: Locale; sp: SP }) {
  const d = dict(l);
  const zones = await attempt(getZones);
  const s = one(sp.s);
  return (
    <div className="wrap page narrow-page">
      <Crumbs siteUrl={SITE_URL} items={[home(l), { name: d.nav.join, href: path(l, 'join') }]} />
      <h1>{d.join.title}</h1>
      <p className="lead">{d.join.text}</p>
      <JoinForm
        locale={l}
        categories={SECTIONS.map((x) => ({ value: x, label: d.sections[x] }))}
        zones={(zones.data ?? []).map((z) => ({ value: z.key, label: tr(z.name, l) }))}
        initialCategory={s && (SECTIONS as readonly string[]).includes(s) ? s : undefined}
      />
    </div>
  );
}

// ───────── Búsqueda (no indexable) ─────────
export async function SearchView({ l, sp }: { l: Locale; sp: SP }) {
  const d = dict(l);
  const q = one(sp.q) ?? '';
  const nq = normalize(q);
  const [biz, guide, posts, settings] = q
    ? await Promise.all([
        attempt(() => listBusinesses({ q })),
        attempt(getGuide),
        attempt(async () => {
          const term = nq.replace(/[%_,()*\\]/g, ' ').trim();
          const r = await publicDb().from('public_posts').select('*').ilike('search_text', `%${term}%`).limit(10);
          if (r.error) throw r.error;
          return r.data as PublicPostRow[];
        }),
        attempt(getSettings),
      ])
    : [null, null, null, null];
  const guideHits = (guide?.data ?? []).filter((g) => g.key !== 'portada' && normalize(`${tr(g.title, l)} ${tr(g.body, l)}`).includes(nq));
  const rate = settings?.data?.rate.nio_per_usd ?? 36.6243;
  const failed = biz?.error || guide?.error;
  return (
    <div className="wrap page">
      <Crumbs siteUrl={SITE_URL} items={[home(l), { name: d.home.searchBtn, href: path(l, 'search') }]} />
      <h1>{d.home.searchLabel}</h1>
      <form action={path(l, 'search')} role="search" className="search inline">
        <label htmlFor="sq" className="sr-only">{d.home.searchLabel}</label>
        <input id="sq" name="q" type="search" defaultValue={q} placeholder={d.home.searchPh} />
        <button className="btn btn-sun">{d.home.searchBtn}</button>
      </form>
      {!q ? <p className="notice">{d.ui.searchEmpty}</p> : failed ? <ConnError l={l} retry={`${path(l, 'search')}?q=${encodeURIComponent(q)}`} /> : (
        <>
          {biz!.data!.length + guideHits.length + (posts?.data?.length ?? 0) === 0 && (
            <div className="notice" role="status"><p><strong>{d.ui.noResults}</strong></p><p>{d.ui.noResultsHint}</p></div>
          )}
          {biz!.data!.length > 0 && <div className="grid">{biz!.data!.map((r) => <BusinessCard key={r.id} row={r} locale={l} rate={rate} />)}</div>}
          {guideHits.length > 0 && (
            <section><h2>{d.ui.searchGuide}</h2><ul className="guide-links">{guideHits.map((g) => <li key={g.key}><Link href={`${path(l, 'guide')}#${g.key}`}>{tr(g.title, l)}</Link></li>)}</ul></section>
          )}
          {(posts?.data?.length ?? 0) > 0 && <section><h2>{d.home.posts}</h2><div className="grid">{posts!.data!.map((p) => <PostCard key={p.id} p={p} l={l} />)}</div></section>}
        </>
      )}
    </div>
  );
}
