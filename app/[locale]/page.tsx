import Link from 'next/link';
import Shell from '@/components/Shell';
import { BusinessCard, DestImg, Icon, JsonLd } from '@/components/ui';
import { seasonActive } from '@/lib/core';
import { attempt, getGuide, getSettings, getZones, listBusinesses, listPosts } from '@/lib/data';
import { SITE_URL } from '@/lib/db';
import { dict, fill, fmtDate, LOCALES, path, SECTIONS, tr, type Locale } from '@/lib/i18n';
import { meta } from '@/lib/seo';

export const revalidate = 300; // la temporada se reevalúa al menos cada 5 minutos

const alts = () => Object.fromEntries(LOCALES.map((l) => [l, path(l)]));

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const d = dict(locale);
  return meta({ locale, title: d.meta.homeTitle, description: d.meta.homeDesc, alternates: alts() });
}

export default async function Home({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale: l } = await params;
  const d = dict(l);
  const [settings, guide, zones, biz, posts, events] = await Promise.all([
    attempt(getSettings), attempt(getGuide), attempt(getZones),
    attempt(() => listBusinesses({ newest: true })), attempt(() => listPosts({ limit: 3 })), attempt(() => listPosts({ upcomingEvents: true, limit: 3 })),
  ]);
  const season = seasonActive(settings.data?.season);
  const rate = settings.data?.rate.nio_per_usd ?? 36.6243;
  const portada = guide.data?.find((g) => g.key === 'portada');
  const newest = (biz.data ?? []).slice(0, 6);
  const zoneCount = (k: string) => (biz.data ?? []).filter((b) => b.zone_key === k).length;
  const guideTeasers = (guide.data ?? []).filter((g) => g.key !== 'portada');

  return (
    <Shell locale={l} alternates={alts()}>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'Organization', name: 'Guide San Juan del Sur', url: `${SITE_URL}/${l}`, logo: `${SITE_URL}/img/logo.png`,
        contactPoint: { '@type': 'ContactPoint', telephone: '+505-5767-3585', contactType: 'customer service', availableLanguage: ['es', 'en', 'fr', 'de', 'it', 'pt'] } }} />
      <section className={`hero${season ? ' is-season' : ''}`} aria-labelledby="hero-title">
        {season && <div className="lights" aria-hidden="true" />}
        <div className="hero-media">
          <DestImg base="/img/portada-cristo" alt={d.home.heroAlt} priority className="hero-img" />
        </div>
        <div className="wrap">
          <div className="hero-card">
            <h1 id="hero-title">{tr(portada?.title, l) || d.nav.home}</h1>
            {tr(portada?.body, l) && <p className="lead">{tr(portada?.body, l)}</p>}
            <form action={path(l, 'search')} role="search" className="search">
              <label htmlFor="home-q" className="sr-only">{d.home.searchLabel}</label>
              <input id="home-q" name="q" type="search" placeholder={d.home.searchPh} autoComplete="off" />
              <button className="btn btn-sun" type="submit">{d.home.searchBtn}</button>
            </form>
          </div>
        </div>
      </section>

      <section className="wrap block" aria-labelledby="cats">
        <h2 id="cats" className="sr-only">{d.home.explore}</h2>
        <ul className="tiles">
          {SECTIONS.map((s) => (
            <li key={s}>
              <Link href={path(l, s)} className="tile"><Icon name={s} /><span>{d.nav[s]}</span></Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="wrap block" aria-labelledby="newest">
        <div className="block-head">
          <h2 id="newest" className={season ? 'gold-detail' : undefined}>{d.home.newest}</h2>
        </div>
        {biz.error ? (
          <p className="notice error" role="alert">{d.ui.connError} <Link href={path(l)}>{d.ui.retry}</Link></p>
        ) : newest.length ? (
          <div className="grid">{newest.map((r) => <BusinessCard key={r.id} row={r} locale={l} rate={rate} />)}</div>
        ) : (
          <p className="notice">{d.home.newestEmpty}</p>
        )}
      </section>

      {zones.data && zones.data.length > 0 && (
        <section className="wrap block" aria-labelledby="zones">
          <div className="block-head">
            <h2 id="zones">{d.home.byZone}</h2>
            <Link href={path(l, 'zones')}>{d.home.seeAll}</Link>
          </div>
          <ul className="zone-list">
            {zones.data.map((z) => (
              <li key={z.key}>
                <Link href={path(l, 'zones', z.key)} className="zone-chip">
                  <span>{tr(z.name, l)}</span>
                  {zoneCount(z.key) > 0 && <span className="count">{zoneCount(z.key)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {guideTeasers.length > 0 && (
        <section className="band" aria-labelledby="guide">
          <div className="wrap block">
            <div className="block-head">
              <h2 id="guide">{d.home.guide}</h2>
              <Link href={path(l, 'guide')}>{d.home.seeAll}</Link>
            </div>
            <ul className="guide-links">
              {guideTeasers.map((g) => tr(g.title, l) && <li key={g.key}><Link href={`${path(l, 'guide')}#${g.key}`}>{tr(g.title, l)}</Link></li>)}
            </ul>
          </div>
        </section>
      )}

      {(events.data?.length || posts.data?.length) ? (
        <section className="wrap block" aria-labelledby="posts">
          <div className="block-head">
            <h2 id="posts">{d.home.posts}</h2>
            <Link href={path(l, 'articles')}>{d.home.seeAll}</Link>
          </div>
          {events.data && events.data.length > 0 && (
            <>
              <h3>{d.home.events}</h3>
              <ul className="post-list">
                {events.data.map((p) => {
                  const loc = p.locales.includes(l) ? l : 'es';
                  return (
                    <li key={p.id}>
                      <Link href={path(loc, 'articles', p.slugs[loc])} hrefLang={loc}>{tr(p.data.title, loc)}</Link>
                      {p.event_start && p.event_end && <span className="muted"> · {fill(d.ui.eventDates, { start: fmtDate(p.event_start, l), end: fmtDate(p.event_end, l) })}</span>}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <ul className="post-list">
            {(posts.data ?? []).map((p) => {
              const loc = p.locales.includes(l) ? l : 'es';
              return (
                <li key={p.id}>
                  <Link href={path(loc, 'articles', p.slugs[loc])} hrefLang={loc}>{tr(p.data.title, loc)}</Link>
                  <span className="muted"> · {fmtDate(p.published_on, l)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="wrap block join-cta" aria-labelledby="join">
        <div>
          <h2 id="join">{d.join.title}</h2>
          <p>{d.join.text}</p>
        </div>
        <Link className="btn btn-sun" href={path(l, 'join')}>{d.join.cta}</Link>
      </section>
    </Shell>
  );
}
