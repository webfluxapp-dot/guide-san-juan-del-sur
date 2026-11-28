import { ContactButton } from './client';
import { BusinessCard, Crumbs, JsonLd, MediaImg, MediaVideo, RichBody } from './ui';
import { SITE_URL } from '@/lib/db';
import { dict, fill, fmtDate, path, tr, type Locale } from '@/lib/i18n';
import type { PostSnap, PublicBusinessRow } from '@/lib/types';

export default function PostView({ p, l, related, rate, preview }: { p: PostSnap; l: Locale; related: PublicBusinessRow[]; rate: number; preview?: boolean }) {
  const d = dict(l);
  const t = (v: any) => tr(v, l);
  const slug = p.slugs[l] ?? p.slugs.es!;
  const url = SITE_URL + path(l, 'articles', slug);
  const extra = p.media.filter((m) => m.id !== p.cover?.id);
  return (
    <article className="wrap page post">
      {!preview && <Crumbs siteUrl={SITE_URL} items={[{ name: d.nav.home, href: path(l) }, { name: d.nav.articles, href: path(l, 'articles') }, { name: t(p.title), href: path(l, 'articles', slug) }]} />}
      {!preview && (
        <JsonLd data={{
          '@context': 'https://schema.org', '@type': p.kind === 'event' ? 'Article' : 'Article', headline: t(p.title), description: t(p.description) || undefined,
          datePublished: p.published_on, dateModified: p.updated_at, inLanguage: l, mainEntityOfPage: url,
          author: { '@type': 'Organization', name: p.author }, publisher: { '@type': 'Organization', name: 'Guide San Juan del Sur', logo: { '@type': 'ImageObject', url: `${SITE_URL}/img/logo.png` } },
          ...(p.cover && { image: Object.values(p.cover.src).at(-1) }),
        }} />
      )}
      <header>
        <p className="meta">{d.kinds[p.kind]} · {fmtDate(p.published_on, l)} · {fill(d.ui.by, { author: p.author })}</p>
        <h1>{t(p.title)}</h1>
        {t(p.description) && <p className="lead">{t(p.description)}</p>}
        {p.kind === 'event' && p.event_start && p.event_end && <p className="badge">{fill(d.ui.eventDates, { start: fmtDate(p.event_start, l), end: fmtDate(p.event_end, l) })}</p>}
      </header>
      {p.cover && <figure className="wide"><MediaImg m={p.cover} locale={l} sizes="(max-width: 900px) 100vw, 860px" />{t(p.cover.caption) && <figcaption>{t(p.cover.caption)}</figcaption>}</figure>}
      <div className="prose"><RichBody text={t(p.body)} /></div>
      {extra.length > 0 && (
        <section className="gallery">
          {extra.map((m) => m.kind === 'video' ? <MediaVideo key={m.id} m={m} locale={l} /> : m.kind === 'image' && (
            <figure key={m.id}><MediaImg m={m} locale={l} />{t(m.caption) && <figcaption>{t(m.caption)}</figcaption>}</figure>
          ))}
        </section>
      )}
      {p.commercial_cta && <ContactButton locale={l} label={d.contact.consult} message={fill(d.msg.article, { title: t(p.title), url })} />}
      {related.length > 0 && (
        <section aria-labelledby="rel">
          <h2 id="rel">{d.ui.relatedPlaces}</h2>
          <div className="grid">{related.map((r) => <BusinessCard key={r.id} row={r} locale={l} rate={rate} />)}</div>
        </section>
      )}
    </article>
  );
}
