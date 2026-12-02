import Link from 'next/link';
import { AgendaButton, Carousel, ContactButton } from './client';
import { BusinessCard, Crumbs, isNew, JsonLd, MediaImg, MediaVideo, Paragraphs, Price } from './ui';
import { PostCard } from './views';
import { SITE_URL } from '@/lib/db';
import { dict, fill, fmtDate, path, tr, type Locale } from '@/lib/i18n';
import type { BusinessSnap, ItemSnap, MediaSnap, PublicBusinessRow, PublicPostRow } from '@/lib/types';

const SCHEMA_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Textos propios de la ficha (el resto viene del diccionario general).
const TXT = {
  es: { photos: 'Fotos del lugar', prev: 'Foto anterior', next: 'Foto siguiente', book: 'Agendar', directions: 'Cómo llegar', openMap: 'Abrir en Google Maps', location: 'Ubicación', highlights: { room: 'Habitaciones', dish: 'Del menú', product: 'Lo que encontrás', experience: 'Experiencias' }, from: 'desde', google: 'reseñas en Google', follow: 'Redes del negocio', website: 'Sitio web', about: 'Sobre el lugar' },
  en: { photos: 'Photos of the place', prev: 'Previous photo', next: 'Next photo', book: 'Book', directions: 'Directions', openMap: 'Open in Google Maps', location: 'Location', highlights: { room: 'Rooms', dish: 'From the menu', product: 'What you’ll find', experience: 'Experiences' }, from: 'from', google: 'reviews on Google', follow: 'Follow the business', website: 'Website', about: 'About the place' },
  fr: { photos: 'Photos du lieu', prev: 'Photo précédente', next: 'Photo suivante', book: 'Réserver', directions: 'Itinéraire', openMap: 'Ouvrir dans Google Maps', location: 'Emplacement', highlights: { room: 'Chambres', dish: 'À la carte', product: 'Ce que vous trouverez', experience: 'Expériences' }, from: 'dès', google: 'avis sur Google', follow: 'Réseaux de l’établissement', website: 'Site web', about: 'À propos' },
  de: { photos: 'Fotos des Ortes', prev: 'Vorheriges Foto', next: 'Nächstes Foto', book: 'Anfragen', directions: 'Route', openMap: 'In Google Maps öffnen', location: 'Lage', highlights: { room: 'Zimmer', dish: 'Aus der Karte', product: 'Was du findest', experience: 'Erlebnisse' }, from: 'ab', google: 'Bewertungen bei Google', follow: 'Kanäle des Betriebs', website: 'Website', about: 'Über den Ort' },
  it: { photos: 'Foto del locale', prev: 'Foto precedente', next: 'Foto successiva', book: 'Prenota', directions: 'Indicazioni', openMap: 'Apri in Google Maps', location: 'Posizione', highlights: { room: 'Camere', dish: 'Dal menù', product: 'Cosa troverai', experience: 'Esperienze' }, from: 'da', google: 'recensioni su Google', follow: 'Social dell’attività', website: 'Sito web', about: 'Il locale' },
  pt: { photos: 'Fotos do lugar', prev: 'Foto anterior', next: 'Próxima foto', book: 'Agendar', directions: 'Como chegar', openMap: 'Abrir no Google Maps', location: 'Localização', highlights: { room: 'Quartos', dish: 'Do cardápio', product: 'O que você encontra', experience: 'Experiências' }, from: 'a partir de', google: 'avaliações no Google', follow: 'Redes do negócio', website: 'Site', about: 'Sobre o lugar' },
} as const;

const ICONS: Record<string, string> = {
  instagram: 'M12 7.3A4.7 4.7 0 1 0 12 16.7 4.7 4.7 0 0 0 12 7.3zm0 7.7a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm6-7.9a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0zM12 3.8c2.7 0 3 0 4 .1 2.7.1 4 1.4 4.1 4.1.1 1 .1 1.3.1 4s0 3-.1 4c-.1 2.7-1.4 4-4.1 4.1-1 .1-1.3.1-4 .1s-3 0-4-.1C5.3 20 4 18.7 3.9 16c-.1-1-.1-1.3-.1-4s0-3 .1-4C4 5.3 5.3 4 8 3.9c1-.1 1.3-.1 4-.1z',
  facebook: 'M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21z',
  tiktok: 'M16.6 3h-3v12.2a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.6a5.7 5.7 0 1 0 4.8 5.6V9a7 7 0 0 0 4 1.3V7.2a4 4 0 0 1-4-4.2z',
  website: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm6.9 8h-3a14 14 0 0 0-1.2-5.2A7 7 0 0 1 18.9 11zM12 5c.9 1.2 1.7 3.4 1.9 6h-3.8C10.3 8.4 11.1 6.2 12 5zM9.3 5.8A14 14 0 0 0 8.1 11h-3a7 7 0 0 1 4.2-5.2zM5.1 13h3a14 14 0 0 0 1.2 5.2A7 7 0 0 1 5.1 13zm6.9 6c-.9-1.2-1.7-3.4-1.9-6h3.8c-.2 2.6-1 4.8-1.9 6zm2.7-.8a14 14 0 0 0 1.2-5.2h3a7 7 0 0 1-4.2 5.2z',
};
const Icon = ({ k }: { k: string }) => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d={ICONS[k]} /></svg>;
const httpsOnly = (u?: string) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : undefined);

export default function BusinessView({ b, l, rate, nearby = [], posts = [], preview }: { b: BusinessSnap; l: Locale; rate: number; nearby?: PublicBusinessRow[]; posts?: PublicPostRow[]; preview?: boolean }) {
  const d = dict(l);
  const x = TXT[l] ?? TXT.es;
  const t = (v: any) => tr(v, l);
  const slug = b.slugs[l] ?? b.slugs.es!;
  const url = SITE_URL + path(l, 'business', slug);
  const mainSection = b.sections[0] ?? 'hotels';
  const isHotel = b.sections.includes('hotels');
  const videos = b.media.filter((m) => m.kind === 'video');
  // Carrusel: fotos del lugar primero y después las de habitaciones, platos o productos.
  const seen = new Set<string>();
  const photos: MediaSnap[] = [...b.media, ...b.items.flatMap((i) => i.media)].filter((m) => m.kind === 'image' && !seen.has(m.id) && seen.add(m.id));
  const kinds: ItemSnap['kind'][] = ['room', 'dish', 'experience', 'product'];
  const groups = kinds.map((k) => [k, b.items.filter((i) => i.kind === k && i.available)] as const).filter(([, list]) => list.length);
  const det = b.details ?? {};
  const logo = httpsOnly(det.logo);
  const social = (['instagram', 'facebook', 'tiktok'] as const).map((k) => [k, httpsOnly(det.social?.[k])] as const).filter(([, u]) => u);
  const g = det.google && Number(det.google.rating) > 0 ? det.google : null;
  const generalMsg = isHotel ? fill(d.msg.hotel, { hotel: b.name, room: d.msg.roomGeneric, dates: '{dates}', url }) : fill(d.msg.business, { business: b.name, url });
  const mapQuery = b.lat != null && b.lng != null ? `${b.lat},${b.lng}` : `${b.name}, ${t(b.address) || ''}, San Juan del Sur, Nicaragua`;
  const mapEmbed = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=17&output=embed`;
  const mapLink = b.map_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;

  const schemaType = b.categories.some((c) => c.key === 'hotel') ? 'Hotel' : isHotel ? 'LodgingBusiness' : b.sections.includes('restaurants') ? 'Restaurant' : b.sections.includes('shops') ? 'Store' : null;
  // Solo datos visibles y verificables; nunca el número central como teléfono del comercio ni estrellas propias.
  const ld: Record<string, any> | null = schemaType && {
    '@context': 'https://schema.org', '@type': schemaType, name: b.name, url,
    ...(t(b.summary) && { description: t(b.summary) }),
    ...(b.cover && { image: Object.values(b.cover.src).at(-1) }),
    ...(logo && { logo }),
    ...(t(b.address) && { address: { '@type': 'PostalAddress', streetAddress: t(b.address), addressLocality: 'San Juan del Sur', addressRegion: 'Rivas', addressCountry: 'NI' } }),
    ...(b.location_confirmed && b.lat != null && b.lng != null && { geo: { '@type': 'GeoCoordinates', latitude: b.lat, longitude: b.lng } }),
    ...(b.hours.some((h) => !h.closed && h.opens && h.closes) && { openingHoursSpecification: b.hours.filter((h) => !h.closed && h.opens && h.closes).map((h) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: SCHEMA_DAYS[h.day], opens: h.opens, closes: h.closes })) }),
    ...(schemaType === 'Restaurant' && t(det.cuisine) && { servesCuisine: t(det.cuisine) }),
    ...((b.website || social.length) && { sameAs: [b.website, ...social.map(([, u]) => u)].filter(Boolean) }),
  };

  const contact = (sticky?: boolean) => (
    <div className="biz-cta">
      <ContactButton locale={l} label={isHotel ? d.contact.consultRoom : d.contact.consult} message={generalMsg.replace('{dates}', sticky ? '' : '{dates}')} withDates={isHotel && !sticky} />
      <AgendaButton label={x.book} />
    </div>
  );

  return (
    <article className="wrap page business biz2" data-chat-business={b.name} data-chat-wa={/^\d{8,15}$/.test(det.whatsapp ?? '') ? det.whatsapp : undefined}>
      {!preview && <Crumbs siteUrl={SITE_URL} items={[{ name: d.nav.home, href: path(l) }, { name: d.nav[mainSection], href: path(l, mainSection) }, { name: b.name, href: path(l, 'business', slug) }]} />}
      {ld && !preview && <JsonLd data={ld} />}

      {photos.length > 0 && (
        <Carousel label={x.photos} prev={x.prev} next={x.next}>
          {photos.map((m, i) => (
            <figure key={m.id}>
              <MediaImg m={m} locale={l} sizes="(max-width: 700px) 100vw, 560px" eager={i < 2} />
              {t(m.caption) && <figcaption>{t(m.caption)}</figcaption>}
            </figure>
          ))}
        </Carousel>
      )}

      <header className="biz2-head">
        {logo && <img className="biz-logo" src={logo} alt="" width={84} height={84} />}
        <div className="biz2-title">
          <h1>{b.name}</h1>
          <p className="meta">
            {b.categories.map((c) => t(c.name)).filter(Boolean).join(' · ')}
            {b.zone && <> · <Link href={path(l, 'zones', b.zone.key)}>{t(b.zone.name)}</Link></>}
          </p>
          <div className="row-wrap">
            {g && (
              <a className="g-rating" href={httpsOnly(g.url) || mapLink} target="_blank" rel="noopener">
                <span className="stars" aria-hidden="true" style={{ ['--r' as any]: Number(g.rating) }} />
                <strong>{Number(g.rating).toLocaleString(l, { maximumFractionDigits: 1 })}</strong>
                {g.count && <span>· {Number(g.count).toLocaleString(l)} {x.google}</span>}
              </a>
            )}
            {isNew(b.first_published_at) && <span className="badge new">{d.ui.newBadge}</span>}
          </div>
        </div>
      </header>

      <nav className="biz-actions" aria-label={b.name}>
        <a className="act" href={mapLink} target="_blank" rel="noopener">{x.directions}</a>
        {b.website && <a className="act" href={b.website} target="_blank" rel="noopener"><Icon k="website" /> {x.website}</a>}
        {social.map(([k, u]) => <a key={k} className="act icon" href={u} target="_blank" rel="noopener" aria-label={k[0].toUpperCase() + k.slice(1)}><Icon k={k} /></a>)}
      </nav>

      <div className="biz-grid">
        <div className="biz-main">
          {t(b.summary) && <div className="biz-lead"><Paragraphs text={t(b.summary)} /></div>}

          {(t(det.cuisine) || t(det.specialties) || t(det.dietary) || det.checkin || det.checkout) && (
            <dl className="facts biz-facts">
              {t(det.cuisine) && <div><dt>{d.ui.cuisine}</dt><dd>{t(det.cuisine)}</dd></div>}
              {t(det.specialties) && <div><dt>{d.ui.specialties}</dt><dd>{t(det.specialties)}</dd></div>}
              {t(det.dietary) && <div><dt>{d.ui.dietary}</dt><dd>{t(det.dietary)}</dd></div>}
              {det.checkin && <div><dt>{d.ui.checkin}</dt><dd>{det.checkin}</dd></div>}
              {det.checkout && <div><dt>{d.ui.checkout}</dt><dd>{det.checkout}</dd></div>}
            </dl>
          )}

          {groups.map(([k, list]) => (
            <section key={k} aria-labelledby={`h-${k}`} className="highlights">
              <h2 id={`h-${k}`}>{x.highlights[k]}</h2>
              {k === 'product' ? (
                <ul className="chips hl-chips">{list.slice(0, 12).map((i) => <li key={i.id}>{t(i.name)}</li>)}</ul>
              ) : (
              <ul className={k === 'dish' ? 'hl-menu' : 'hl-cards'}>
                {list.slice(0, k === 'dish' ? 10 : k === 'experience' ? 24 : 8).map((i) => {
                  const img = i.media.find((m) => m.kind === 'image');
                  return (
                    <li key={i.id}>
                      {k !== 'dish' && img && <MediaImg m={img} locale={l} sizes="220px" />}
                      <span className="hl-name">{t(i.name)}</span>
                      {i.price != null && <span className="hl-price">{k !== 'dish' && <small>{x.from} </small>}<Price price={i.price} currency={i.currency} unit={i.unit} locale={l} rate={rate} /></span>}
                    </li>
                  );
                })}
              </ul>
              )}
              {k === 'dish' && b.menu_pdf?.src.file && <p><a href={b.menu_pdf.src.file} target="_blank" rel="noopener">{d.ui.menuPdf} (PDF)</a></p>}
              {k !== 'product' && <p className="small muted">{d.ui.priceNote}</p>}
            </section>
          ))}

          {t(b.story) && <section aria-labelledby="story"><h2 id="story">{x.about}</h2><Paragraphs text={t(b.story)} /></section>}

          {videos.length > 0 && <section aria-labelledby="vid"><h2 id="vid">{d.ui.videos}</h2>{videos.map((v) => <MediaVideo key={v.id} m={v} locale={l} />)}</section>}

          <section aria-labelledby="loc" className="biz-map">
            <h2 id="loc">{x.location}</h2>
            {t(b.address) && <p>{t(b.address)}</p>}
            <iframe title={`${x.location}: ${b.name}`} src={mapEmbed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
            <p><a className="btn btn-outline btn-small" href={mapLink} target="_blank" rel="noopener">{x.openMap}</a></p>
          </section>

          {b.reviews.length > 0 && (
            <section aria-labelledby="rev">
              <h2 id="rev">{d.ui.reviews}</h2>
              {b.rating && <p className="rating">{fill(d.ui.ratingSummary, { avg: b.rating.avg, n: b.rating.count })}</p>}
              <ul className="reviews">
                {b.reviews.map((r) => (
                  <li key={r.id}>
                    <blockquote lang={r.lang}><p>{r.body}</p></blockquote>
                    <p className="small">
                      — {r.author} · {fmtDate(r.date, l)}
                      {r.rating != null && <> · {r.rating}/5</>}
                      <br />
                      <span className="muted">{d.ui.provenance}: {r.provenance}</span>
                      {r.provided_by_business && <> · <em>{d.ui.providedByBusiness}</em></>}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="biz-side">
          <div className="panel biz-contact">
            {logo && <img className="biz-logo small" src={logo} alt="" width={48} height={48} />}
            <p className="h-small">{b.name}</p>
            {contact()}
          </div>

          {b.hours.length > 0 && (
            <div className="panel">
              <h2 className="h-small">{d.ui.hours}</h2>
              <table className="hours"><tbody>
                {b.hours.map((h, i) => <tr key={i}><th scope="row">{d.ui.days[h.day]}</th><td>{h.closed ? d.ui.closed : `${h.opens ?? ''}–${h.closes ?? ''}`}</td></tr>)}
              </tbody></table>
              {t(b.season_exceptions) && <p className="small"><strong>{d.ui.seasonExceptions}:</strong> {t(b.season_exceptions)}</p>}
            </div>
          )}

          {(b.services.length > 0 || b.payment_methods.length > 0 || t(b.accessibility)) && (
            <div className="panel">
              {b.services.length > 0 && <><h2 className="h-small">{d.ui.services}</h2><ul className="chips">{b.services.filter((s) => d.services[s]).map((s) => <li key={s}>{d.services[s]}</li>)}</ul></>}
              {b.payment_methods.length > 0 && <><h2 className="h-small">{d.ui.payments}</h2><ul className="chips">{b.payment_methods.filter((s) => d.payments[s]).map((s) => <li key={s}>{d.payments[s]}</li>)}</ul></>}
              {t(b.accessibility) && <><h2 className="h-small">{d.ui.accessibility}</h2><p>{t(b.accessibility)}</p></>}
            </div>
          )}

          {social.length > 0 && (
            <div className="panel">
              <h2 className="h-small">{x.follow}</h2>
              <p className="row-wrap">{social.map(([k, u]) => <a key={k} className="act icon" href={u} target="_blank" rel="noopener" aria-label={k[0].toUpperCase() + k.slice(1)}><Icon k={k} /></a>)}</p>
            </div>
          )}
          <p className="small muted">{fill(d.ui.updated, { date: fmtDate(b.updated_at, l) })}</p>
        </aside>
      </div>

      <div className="biz-sticky">{contact(true)}</div>

      {posts.length > 0 && <section aria-labelledby="bp"><h2 id="bp">{d.home.posts}</h2><div className="grid">{posts.map((p) => <PostCard key={p.id} p={p} l={l} />)}</div></section>}

      {nearby.length > 0 && b.zone && (
        <section aria-labelledby="near">
          <h2 id="near">{fill(d.ui.nearby, { zone: t(b.zone.name) })}</h2>
          <div className="grid">{nearby.map((r) => <BusinessCard key={r.id} row={r} locale={l} rate={rate} />)}</div>
        </section>
      )}
    </article>
  );
}
