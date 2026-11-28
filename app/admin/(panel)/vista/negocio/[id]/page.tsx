import BusinessView from '@/components/BusinessView';
import { requireAdmin } from '@/lib/db-server';
import { buildBusinessSnap, loadBusinessRaw, mediaPaths } from '@/lib/snapshot';
import { isLocale, LOCALES } from '@/lib/i18n';

/** Vista previa del borrador guardado, con medios privados firmados. No indexable (X-Robots-Tag en /admin). */
export default async function Preview({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ l?: string }> }) {
  const { id } = await params;
  const l0 = (await searchParams).l ?? 'es';
  const l = isLocale(l0) ? l0 : 'es';
  const { db } = (await requireAdmin())!;
  const raw = await loadBusinessRaw(db, id);
  const paths = mediaPaths(raw.media);
  const { data: signed } = paths.length ? await db.storage.from('media').createSignedUrls(paths, 3600) : { data: [] };
  const map = Object.fromEntries((signed ?? []).map((s) => [s.path, s.signedUrl]));
  const { data: setting } = await db.from('settings').select('value').eq('key', 'exchange_rate').single();
  const rate = Number(setting?.value?.nio_per_usd) || 36.6243;
  const { snap } = buildBusinessSnap(raw, (p) => map[p] ?? '', rate);
  return (
    <>
      <div className="preview-bar">
        <strong>Vista previa · borrador guardado</strong> · Idioma:
        {LOCALES.map((x) => <a key={x} href={`?l=${x}`} aria-current={x === l ? 'true' : undefined}> {x.toUpperCase()}</a>)}
        {' · '}<a href={`/admin/negocios/${id}`}>Volver al editor</a>
      </div>
      <BusinessView b={snap} l={l} rate={rate} preview />
    </>
  );
}
