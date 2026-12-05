'use client';
// Reels: videos verticales uno por pantalla, como en TikTok. En lugar de «me gusta», WhatsApp para consultar o reservar.
// Se reproduce solo el video visible (silenciado hasta que la persona activa el sonido); con «reducir movimiento» no hay autoplay.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { waLink } from '@/lib/core';
import type { Reel } from '@/lib/data';
import { dict, fill, FEED, type Locale } from '@/lib/i18n';
import { SOCIAL_ICONS } from '@/lib/icons';

const WA = 'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8 0-1.4.7-2 1-2.3.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.1.1.7-.1 1.3z';
const SOUND_ON = 'M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z';
const SOUND_OFF = 'M4 9v6h4l5 4V5L8 9H4zm12.6 3 2.2-2.2-1.4-1.4-2.2 2.2-2.2-2.2-1.4 1.4 2.2 2.2-2.2 2.2 1.4 1.4 2.2-2.2 2.2 2.2 1.4-1.4z';
const Svg = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d={d} /></svg>;

export default function Reels({ reels, l, siteUrl }: { reels: Reel[]; l: Locale; siteUrl: string }) {
  const t = FEED[l], d = dict(l);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState<Record<string, boolean>>({});
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = box.current;
    if (!root) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const v = e.target as HTMLVideoElement;
        if (e.isIntersecting && e.intersectionRatio > 0.6) {
          if (v.preload !== 'auto') v.preload = 'auto';
          if (!still) v.play().catch(() => setPaused((p) => ({ ...p, [v.dataset.id!]: true })));
        } else v.pause();
      }
    }, { root, threshold: [0, 0.6, 1] });
    root.querySelectorAll('video').forEach((v) => io.observe(v));
    return () => io.disconnect();
  }, [reels]);

  useEffect(() => { box.current?.querySelectorAll('video').forEach((v) => { v.muted = muted; }); }, [muted]);

  const toggle = (v: HTMLVideoElement) => {
    if (v.paused) v.play().then(() => setPaused((p) => ({ ...p, [v.dataset.id!]: false }))).catch(() => {});
    else { v.pause(); setPaused((p) => ({ ...p, [v.dataset.id!]: true })); }
  };
  // Flechas del teclado: un reel por pulsación.
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const el = box.current!;
    el.scrollBy({ top: (e.key === 'ArrowDown' ? 1 : -1) * el.clientHeight, behavior: 'smooth' });
  };

  if (!reels.length) return <p className="notice reels-empty">{t.reelsEmpty}</p>;

  return (
    <div className="reels" ref={box} tabIndex={0} onKeyDown={onKey} aria-label={t.reels}>
      {reels.map((r) => {
        const msg = r.business ? fill(d.msg.business, { business: r.business, url: siteUrl + r.href }) : `${d.msg.general} ${siteUrl + r.href}`;
        return (
          <section className="reel" key={r.id} aria-label={r.title}>
            <video
              data-id={r.id} src={r.src} poster={r.poster ?? undefined} width={r.w ?? 720} height={r.h ?? 1280}
              muted playsInline loop preload="metadata" onClick={(e) => toggle(e.currentTarget)}
              onPlay={() => setPaused((p) => ({ ...p, [r.id]: false }))}
            >
              {r.captions && <track kind="subtitles" src={r.captions.src} srcLang={r.captions.lang} label={d.ui.subtitles} default />}
            </video>
            {paused[r.id] && (
              <button type="button" className="reel-play" aria-label={t.play} onClick={(e) => toggle(e.currentTarget.parentElement!.querySelector('video')!)}>▶</button>
            )}
            <div className="reel-rail">
              <a className="reel-wa" href={waLink(msg)} target="_blank" rel="noopener" aria-label={`${t.whatsapp}: ${r.title}`}>
                <Svg d={WA} /><span>WhatsApp</span>
              </a>
              {r.social.map(([k, u]) => (
                <a key={k} className="reel-icon" href={u} target="_blank" rel="noopener" aria-label={`${k} · ${r.title}`}><Svg d={SOCIAL_ICONS[k]} /></a>
              ))}
              <button type="button" className="reel-icon" aria-label={muted ? t.sound : t.mute} aria-pressed={!muted} onClick={() => setMuted((m) => !m)}>
                <Svg d={muted ? SOUND_OFF : SOUND_ON} />
              </button>
            </div>
            <div className="reel-info">
              <h2><Link href={r.href}>{r.title}</Link></h2>
              {r.sub && <p className="reel-sub">{r.sub}</p>}
              {r.text && <p className="reel-text">{r.text}</p>}
              <div className="reel-actions">
                <a className="btn btn-wa" href={waLink(msg)} target="_blank" rel="noopener"><Svg d={WA} />{t.whatsapp}</a>
                <Link className="btn btn-ghost-light" href={r.href}>{t.view}</Link>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
