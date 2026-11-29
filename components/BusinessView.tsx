import Link from 'next/link';
import { ContactButton } from './client';
import { BusinessCard, Crumbs, isNew, JsonLd, MediaImg, MediaVideo, Paragraphs, Price } from './ui';
import { PostCard } from './views';
import { SITE_URL } from '@/lib/db';
import { dict, fill, fmtDate, path, tr, type Locale } from '@/lib/i18n';
import type { BusinessSnap, ItemSnap, PublicBusinessRow, PublicPostRow } from '@/lib/types';

const SCHEMA_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function BusinessView({ b, l, rate, nearby = [], posts = [], preview }: { b: BusinessSnap; l: Locale; rate: number; nearby?: PublicBusinessRow[]; posts?: PublicPostRow[]; preview?: boolean }) {
  const d = dict(l);
  const t = (v: any) => tr(v, l);
  const slug = b.slugs[l] ?? b.slugs.es!;
  const url = SITE_URL + path(l, 'business', slug);
  const mainSection = b.sections[0] ?? 'hotels';
  const cat = b.categories[0];
  const images = b.media.filter((m) => m.kind === 'image');
  const videos = b.media.filter((m) => m.kind === 'video');
  const by = (k: ItemSnap['kind']) => b.items.filter((i) => i.kind === k);
  const rooms = by('room'), dishes = by('dish'), experiences = by('experience'), products = by('product');
  const isHotel = b.sections.includes('hotels');
  const hotelMsg = (room: string) => fill(d.msg.hotel, { hotel: b.name, room, dates: '{dates}', url });
  const itemMsg = (item: string) => fill(d.msg.item, { item, business: b.name, url });

  const schemaType = b.categories.some((c) => c.key === 'hotel') ? 'Hotel' : isHotel ? 'LodgingBusiness' : b.sections.includes('restaurants') ? 'Restaurant' : b.sections.includes('shops') ? 'Store' : null;
  // Solo datos visibles y verificables; nunca el número central como teléfono del comercio ni estrellas.
  const ld: Record<string, any> | null = schemaType && {
    '@context': 'https://schema.org', '@type': schemaType, name: b.name, url,
    ...(t(b.summary) && { description: t(b.summary) }),
    ...(b.cover && { image: Object.values(b.cover.src).at(-1) }),
    ...(t(b.address) && { address: { '@type': 'PostalAddress', streetAddress: t(b.address), addressLocality: 'San Juan del Sur', addressRegion: 'Rivas', addressCountry: 'NI' } }),
    ...(b.location_confirmed && b.lat != null && b.lng != null && { geo: { '@type': 'GeoCoordinates', latitude: b.lat, longitude: b.lng } }),
    ...(b.hours.some((h) => !h.closed && h.opens && h.closes) && { openingHoursSpecification: b.hours.filter((h) => !h.closed && h.opens && h.closes).map((h) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: SCHEMA_DAYS[h.day], opens: h.opens, closes: h.closes })) }),
    ...(schemaType === 'Restaurant' && t(b.details.cuisine) && { servesCuisine: t(b.details.cuisine) }),
    ...(b.website && { sameAs: [b.website] }),
  };

  return (
    <article className="wrap page business" data-chat-business={b.name}>
      {!preview && <Crumbs siteUrl={SITE_URL} items={[{ name: d.nav.home, href: path(l) }, { name: d.nav[mainSection], href: path(l, mainSection) }, { name: b.name, href: path(l, 'business', slug) }]} />}
      {ld && !preview && <JsonLd data={ld} />}
      <header className="biz-head">
        <h1>{b.name}</h1>
        <p className="meta">
          {b.categories.map((c) => t(c.name)).filter(Boolean).join(' · ')}
          {b.zone && <> · <Link href={path(l, 'zones', b.zone.key)}>{t(b.zone.name)}</Link></>}
        </p>
        {isNew(b.first_published_at) && <span className="badge new">{d.ui.newBadge}</span>}
      </header>

      {images.length > 0 && (
        <section className="gallery" aria-label={d.ui.photos}>
          {images.map((m, i) => (
            <figure key={m.id} className={i === 0 ? 'lead-photo' : undefined}>
              <MediaImg m={m} locale={l} sizes={i === 0 ? '(max-width: 900px) 100vw, 860px' : '(max-width: 600px) 50vw, 280px'} />
              {t(m.caption) && <figcaption>{t(m.caption)}</figcaption>}
            </figure>
          ))}
        </section>
      )}

      <div className="biz-grid">
        <div className="biz-main">
          {t(b.summary) && <Paragraphs text={t(b.summary)} />}

          {(t(b.details.cuisine) || t(b.details.specialties) || t(b.details.dietary) || b.details.checkin || b.details.checkout) && (
            <dl className="facts">
              {t(b.details.cuisine) && <><dt>{d.ui.cuisine}</dt><dd>{t(b.details.cuisine)}</dd></>}
              {t(b.details.specialties) && <><dt>{d.ui.specialties}</dt><dd>{t(b.details.specialties)}</dd></>}
              {t(b.details.dietary) && <><dt>{d.ui.dietary}</dt><dd>{t(b.details.dietary)}</dd></>}
              {b.details.checkin && <><dt>{d.ui.checkin}</dt><dd>{b.details.checkin}</dd></>}
              {b.details.checkout && <><dt>{d.ui.checkout}</dt><dd>{b.details.checkout}</dd></>}
            </dl>
          )}

          {rooms.length > 0 && (
            <section aria-labelledby="rooms">
              <h2 id="rooms">{d.ui.rooms}</h2>
              <div className="items">
                {rooms.map((r) => {
                  const a = r.attributes;
                  const amen = (['ac', 'pool', 'parking', 'breakfast'] as const).filter((k) => a[k]);
                  return (
                    <article key={r.id} className="item">
                      {r.media.filter((m) => m.kind === 'image').slice(0, 3).map((m) => <MediaImg key={m.id} m={m} locale={l} sizes="(max-width: 600px) 100vw, 300px" className="item-photo" />)}
                      <h3>{t(r.name)}</h3>
                      {t(r.description) && <p>{t(r.description)}</p>}
                      <ul className="chips">
                        {a.capacity && <li>{fill(d.ui.capacity, { n: a.capacity })}</li>}
                        {t(a.beds) && <li>{d.ui.beds}: {t(a.beds)}</li>}
                        {amen.map((k) => <li key={k}>{d.services[k]}</li>)}
                      </ul>
                      <p><Price price={r.price} currency={r.currency} unit={r.unit} locale={l} rate={rate} />{t(r.occupancy) && <span className="muted"> · {d.ui.occupancy}: {t(r.occupancy)}</span>}</p>
                      {!r.available && <p className="muted">{d.ui.unavailable}</p>}
                      <ContactButton locale={l} label={d.contact.consultRoom} message={hotelMsg(t(r.name))} withDates variant="secondary" />
                    </article>
                  );
                })}
              </div>
              <p className="small muted">{d.ui.priceNote}</p>
            </section>
          )}

          {dishes.length > 0 && (
            <section aria-labelledby="menu">
              <h2 id="menu">{d.ui.menu}</h2>
              {[...b.menu_categories, { id: null as string | null, name: {} }].map((c) => {
                const list = dishes.filter((i) => i.category_id === c.id || (c.id === null && !b.menu_categories.some((mc) => mc.id === i.category_id)));
                if (!list.length) return null;
                return (
                  <div key={c.id ?? 'other'} className="menu-cat">
                    {t(c.name) && <h3>{t(c.name)}</h3>}
                    <ul className="menu-list">
                      {list.map((i) => (
                        <li key={i.id} className={i.available ? undefined : 'unavailable'}>
                          {i.media[0]?.kind === 'image' && <MediaImg m={i.media[0]} locale={l} sizes="96px" className="dish-photo" />}
                          <div className="dish-text">
                            <div className="dish-row"><strong>{t(i.name)}</strong><Price price={i.price} currency={i.currency} unit={i.unit} locale={l} rate={rate} /></div>
                            {t(i.description) && <p className="small">{t(i.description)}</p>}
                            {!i.available && <p className="small muted">{d.ui.unavailable}</p>}
                            <ContactButton locale={l} label={d.contact.consultDish} message={fill(d.msg.dish, { dish: t(i.name), restaurant: b.name, url })} variant="small" />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
              <p className="small muted">{d.ui.priceNote}</p>
              <ContactButton locale={l} label={d.contact.consultMenu} message={fill(d.msg.menu, { restaurant: b.name, url })} />
            </section>
          )}
          {b.menu_pdf?.src.file && <p><a href={b.menu_pdf.src.file} target="_blank" rel="noopener">{d.ui.menuPdf} (PDF)</a></p>}

          {experiences.length > 0 && (
            <section aria-labelledby="exp">
              <h2 id="exp">{d.ui.experiences}</h2>
              <div className="items">
                {experiences.map((x) => {
                  const a = x.attributes;
                  return (
                    <article key={x.id} className="item">
                      {x.media.filter((m) => m.kind === 'image').slice(0, 2).map((m) => <MediaImg key={m.id} m={m} locale={l} sizes="(max-width: 600px) 100vw, 300px" className="item-photo" />)}
                      <h3>{t(x.name)}</h3>
                      {t(x.description) && <p>{t(x.description)}</p>}
                      <dl className="facts">
                        {t(a.duration) && <><dt>{d.ui.duration}</dt><dd>{t(a.duration)}</dd></>}
                        {t(a.meeting_point) && <><dt>{d.ui.meetingPoint}</dt><dd>{t(a.meeting_point)}</dd></>}
                        {a.level && d.levels[a.level] && <><dt>{d.ui.level}</dt><dd>{d.levels[a.level]}</dd></>}
                        {t(a.includes) && <><dt>{d.ui.includes}</dt><dd>{t(a.includes)}</dd></>}
                        {t(a.bring) && <><dt>{d.ui.bring}</dt><dd>{t(a.bring)}</dd></>}
                        {t(a.season) && <><dt>{d.ui.season}</dt><dd>{t(a.season)}</dd></>}
                        {t(a.restrictions) && <><dt>{d.ui.restrictions}</dt><dd>{t(a.restrictions)}</dd></>}
                      </dl>
                      <p><Price price={x.price} currency={x.currency} unit={x.unit} locale={l} rate={rate} /></p>
                      {!x.available && <p className="muted">{d.ui.unavailable}</p>}
                      <ContactButton locale={l} label={d.contact.consultExperience} message={itemMsg(t(x.name))} variant="secondary" />
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {products.length > 0 && (
            <section aria-labelledby="prod">
              <h2 id="prod">{d.ui.products}</h2>
              <div className="items">
                {products.map((p) => (
                  <article key={p.id} className="item">
                    {p.media.filter((m) => m.kind === 'image').slice(0, 2).map((m) => <MediaImg key={m.id} m={m} locale={l} sizes="(max-width: 600px) 100vw, 300px" className="item-photo" />)}
                    <h3>{t(p.name)}</h3>
                    {t(p.description) && <p>{t(p.description)}</p>}
                    {t(p.attributes.variants) && <p className="small">{d.ui.variants}: {t(p.attributes.variants)}</p>}
                    <p><Price price={p.price} currency={p.currency} unit={p.unit} locale={l} rate={rate} /></p>
                    <p className="small">{p.available ? d.ui.available : d.ui.unavailable}</p>
                    <ContactButton locale={l} label={d.contact.consultProduct} message={itemMsg(t(p.name))} variant="secondary" />
                  </article>
                ))}
              </div>
            </section>
          )}

          {t(b.story) && <section aria-labelledby="story"><h2 id="story">{d.ui.story}</h2><Paragraphs text={t(b.story)} /></section>}

          {videos.length > 0 && <section aria-labelledby="vid"><h2 id="vid">{d.ui.videos}</h2>{videos.map((v) => <MediaVideo key={v.id} m={v} locale={l} />)}</section>}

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
          <div className="panel">
            {!rooms.length && !dishes.length && !experiences.length && !products.length && (
              <ContactButton locale={l} label={isHotel ? d.contact.consultRoom : d.contact.consult} message={isHotel ? hotelMsg(d.msg.roomGeneric) : fill(d.msg.business, { business: b.name, url })} withDates={isHotel} />
            )}
            {rooms.length > 0 && <ContactButton locale={l} label={d.contact.consultRoom} message={hotelMsg(d.msg.roomGeneric)} withDates />}
            {(dishes.length > 0 || experiences.length > 0 || products.length > 0) && <ContactButton locale={l} label={d.contact.consult} message={fill(d.msg.business, { business: b.name, url })} />}
            {t(b.address) && <><h2 className="h-small">{d.ui.address}</h2><p>{t(b.address)}</p></>}
            {b.location_confirmed && <p className="small">✓ {d.ui.locationConfirmed}</p>}
            <p className="row-wrap">
              {b.map_url && <a className="btn btn-outline btn-small" href={b.map_url} target="_blank" rel="noopener">{d.ui.map}</a>}
              {b.website && <a className="btn btn-outline btn-small" href={b.website} target="_blank" rel="noopener">{d.ui.website}</a>}
            </p>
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
          <p className="small muted">{fill(d.ui.updated, { date: fmtDate(b.updated_at, l) })}</p>
        </aside>
      </div>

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
