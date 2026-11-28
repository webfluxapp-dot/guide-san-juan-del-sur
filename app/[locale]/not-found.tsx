import Link from 'next/link';
import { DICTS, LOCALES, path } from '@/lib/i18n';

export default function NotFound() {
  return (
    <main id="main" className="wrap page narrow-page">
      <h1>{DICTS.es.ui.notFoundTitle}</h1>
      <p>{DICTS.es.ui.notFoundText}</p>
      <ul className="zone-list">
        {LOCALES.map((l) => <li key={l}><Link className="zone-chip" href={path(l)} lang={l}>{DICTS[l].ui.backHome}</Link></li>)}
      </ul>
    </main>
  );
}
