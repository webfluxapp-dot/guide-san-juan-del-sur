'use client';
import { useId, useMemo, useState } from 'react';
import { CONTACT, waLink } from '@/lib/core';
import { dict, fill, type Locale } from '@/lib/i18n';

type ContactProps = {
  locale: Locale;
  label: string;
  /** Plantilla ya completada; si `withDates`, puede contener {dates}. */
  message: string;
  withDates?: boolean;
  variant?: 'primary' | 'secondary' | 'small';
};

/** Abre WhatsApp hacia la central de Guide. Funciona sin JS (es un enlace) y ofrece copiar número y mensaje. */
export function ContactButton({ locale, label, message, withDates, variant = 'primary' }: ContactProps) {
  const d = dict(locale);
  const [dates, setDates] = useState('');
  const [opened, setOpened] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const id = useId();
  const text = useMemo(
    () => (withDates ? message.replace('{dates}', dates.trim() ? fill(d.msg.dates, { dates: dates.trim() }) : '') : message),
    [message, dates, withDates, d],
  );
  const copy = async (v: string, what: string) => {
    try {
      await navigator.clipboard.writeText(v);
      setCopied(what);
    } catch {
      setCopied('error');
    }
  };
  return (
    <div className={`contact contact-${variant}`}>
      {withDates && (
        <label className="field" htmlFor={id + 'd'}>
          <span>{d.contact.dates}</span>
          <input id={id + 'd'} value={dates} onChange={(e) => setDates(e.target.value)} placeholder={d.contact.datesPh} />
        </label>
      )}
      <a className={`btn ${variant === 'secondary' ? 'btn-outline' : variant === 'small' ? 'btn-small' : 'btn-wa'}`} href={waLink(text)} target="_blank" rel="noopener" onClick={() => setOpened(true)}>
        {label}
      </a>
      {variant !== 'small' && <p className="small muted">{d.contact.recipient}</p>}
      {opened && (
        <div className="fallback" role="status">
          <p className="small">{d.contact.disclaimer}</p>
          <p className="small"><strong>{d.contact.fallbackTitle}</strong> {d.contact.fallbackText}</p>
          <div className="row-wrap">
            <button type="button" className="btn btn-outline btn-small" onClick={() => copy(CONTACT.display, 'n')}>{d.contact.copyNumber}</button>
            <button type="button" className="btn btn-outline btn-small" onClick={() => copy(text, 'm')}>{d.contact.copyMessage}</button>
            <button type="button" className="btn btn-link btn-small" onClick={() => setOpened(false)}>{d.contact.close}</button>
          </div>
          {copied && <p className="small" aria-live="polite">{copied === 'error' ? d.contact.copyFailed : d.contact.copied}</p>}
          <textarea readOnly value={`${CONTACT.display}\n\n${text}`} rows={4} aria-label={d.contact.copyMessage} />
        </div>
      )}
    </div>
  );
}

type Opt = { value: string; label: string };
export function JoinForm({ locale, categories, zones, initialCategory }: { locale: Locale; categories: Opt[]; zones: Opt[]; initialCategory?: string }) {
  const d = dict(locale);
  const [f, setF] = useState({ name: '', category: initialCategory ?? '', zone: '', service: '' });
  const [tried, setTried] = useState(false);
  const label = (opts: Opt[], v: string) => opts.find((o) => o.value === v)?.label ?? v;
  const zoneLabel = f.zone === '__other' ? d.join.otherZone : label(zones, f.zone);
  const msg = fill(d.msg.join, { business: f.name.trim(), category: label(categories, f.category), zone: zoneLabel, service: f.service.trim() });
  const valid = f.name.trim() && f.category && f.zone && f.service.trim();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const bad = (v: string) => tried && !v.trim();
  return (
    <form className="join-form" onSubmit={(e) => { e.preventDefault(); setTried(true); if (valid) window.open(waLink(msg), '_blank', 'noopener'); }} noValidate>
      <label className="field"><span>{d.join.name} *</span><input value={f.name} onChange={set('name')} required aria-invalid={bad(f.name)} autoComplete="organization" /></label>
      <label className="field"><span>{d.join.category} *</span>
        <select value={f.category} onChange={set('category')} required aria-invalid={bad(f.category)}>
          <option value="">—</option>
          {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </label>
      <label className="field"><span>{d.join.zone} *</span>
        <select value={f.zone} onChange={set('zone')} required aria-invalid={bad(f.zone)}>
          <option value="">—</option>
          {zones.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
          <option value="__other">{d.join.otherZone}</option>
        </select>
      </label>
      <label className="field"><span>{d.join.service} *</span><textarea value={f.service} onChange={set('service')} rows={3} placeholder={d.join.servicePh} required aria-invalid={bad(f.service)} /></label>
      <div className="preview" aria-live="polite">
        <p className="small"><strong>{d.join.preview}</strong></p>
        <p className="bubble">{msg}</p>
      </div>
      {tried && !valid && <p className="error" role="alert">{d.join.required}</p>}
      {valid ? (
        <ContactButton locale={locale} label={d.join.send} message={msg} />
      ) : (
        <button type="submit" className="btn btn-wa">{d.join.send}</button>
      )}
      <p className="small">{d.join.note}</p>
    </form>
  );
}
