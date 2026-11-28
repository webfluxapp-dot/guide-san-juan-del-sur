import Link from 'next/link';
import { CONTACT, waLink } from '@/lib/core';
import { attempt, getSettings, getSources } from '@/lib/data';
import { LOCALES, LOCALE_NAMES, dict, path, SECTIONS, type Locale } from '@/lib/i18n';
import { EmergencyCard, Icon } from './ui';

export type Alternates = Partial<Record<Locale, string>>;

export default async function Shell({ locale, alternates, children }: { locale: Locale; alternates?: Alternates; children: React.ReactNode }) {
  const d = dict(locale);
  const [settings, sources] = await Promise.all([attempt(getSettings), attempt(getSources)]);
  const emergency = settings.data?.emergency ?? { police: '118', ambulance: '128', source_id: 'state-dept', checked_on: '2026-11-28' };
  const nav = [...SECTIONS.map((s) => ({ href: path(locale, s), label: d.nav[s] })), { href: path(locale, 'zones'), label: d.nav.zones }, { href: path(locale, 'guide'), label: d.nav.guide }, { href: path(locale, 'articles'), label: d.nav.articles }];

  return (
    <>
      <a href="#main" className="skip">{d.nav.skip}</a>
      <header className="site-header">
        <div className="wrap header-row">
          <Link href={path(locale)} className="logo">
            <img src="/img/logo.png" width={392} height={387} alt="Guide San Juan del Sur" />
          </Link>
          <nav aria-label={d.nav.menu} className="nav-desktop">
            <ul>{nav.map((n) => <li key={n.href}><Link href={n.href}>{n.label}</Link></li>)}</ul>
          </nav>
          <div className="header-actions">
            <details className="lang">
              <summary aria-label={d.nav.language}><span aria-hidden="true">🌐</span> {locale.toUpperCase()}</summary>
              <ul>
                {LOCALES.map((l) => (
                  <li key={l}>
                    <a href={alternates?.[l] ?? path(l)} hrefLang={l} lang={l} aria-current={l === locale ? 'true' : undefined}>{LOCALE_NAMES[l]}</a>
                  </li>
                ))}
              </ul>
            </details>
            <a className="btn btn-sun btn-small hide-sm" href={waLink(d.msg.general)} target="_blank" rel="noopener">{d.contact.consult}</a>
            <details className="nav-mobile">
              <summary>{d.nav.menu}</summary>
              <ul>
                {nav.map((n) => <li key={n.href}><Link href={n.href}>{n.label}</Link></li>)}
                <li><Link href={path(locale, 'join')}>{d.nav.join}</Link></li>
              </ul>
            </details>
          </div>
        </div>
      </header>

      <main id="main">{children}</main>

      <footer className="site-footer">
        <div className="wrap footer-grid">
          <div>
            <img src="/img/logo.png" width={120} height={118} alt="Guide San Juan del Sur" loading="lazy" />
            <p>{d.ui.footerAbout}</p>
            <p>
              <a href={waLink(d.msg.general)} target="_blank" rel="noopener">{d.contact.consult} · WhatsApp</a>
              <br />
              <a href={CONTACT.tel}>{d.contact.call}: {CONTACT.display}</a>
            </p>
            <p><Link className="btn btn-sun btn-small" href={path(locale, 'join')}>{d.nav.join}</Link></p>
          </div>
          <nav aria-label={d.nav.guide}>
            <ul className="footer-links">
              {nav.map((n) => <li key={n.href}><Link href={n.href}>{n.label}</Link></li>)}
            </ul>
          </nav>
          <EmergencyCard locale={locale} e={emergency} sources={sources.data ?? undefined} />
        </div>
        <p className="signature">Desarrollada por Webflux Soluciones Digitales · Jezer Balladares</p>
      </footer>

      <a className="wa-float" href={waLink(d.msg.general)} target="_blank" rel="noopener" aria-label={d.contact.floating}>
        <Icon name="wa" />
        <span>{d.contact.consult}</span>
      </a>
    </>
  );
}
