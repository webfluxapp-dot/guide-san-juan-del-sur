import PostView from '@/components/PostView';
import { requireAdmin } from '@/lib/db-server';
import { buildPostSnap, loadPostRaw, mediaPaths } from '@/lib/snapshot';
import { isLocale, LOCALES } from '@/lib/i18n';

export default async function Preview({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ l?: string }> }) {
  const { id } = await params;
  const l0 = (await searchParams).l ?? 'es';
  const l = isLocale(l0) ? l0 : 'es';
  const { db } = (await requireAdmin())!;
  const raw = await loadPostRaw(db, id);
  const paths = mediaPaths(raw.media);
  const { data: signed } = paths.length ? await db.storage.from('media').createSignedUrls(paths, 3600) : { data: [] };
  const map = Object.fromEntries((signed ?? []).map((s) => [s.path, s.signedUrl]));
  const { snap } = buildPostSnap(raw, (p) => map[p] ?? '');
  return (
    <>
      <div className="preview-bar">
        <strong>Vista previa</strong> ·
        {LOCALES.map((x) => <a key={x} href={`?l=${x}`} aria-current={x === l ? 'true' : undefined}> {x.toUpperCase()}</a>)}
        {' · '}<a href={`/admin/publicaciones/${id}`}>Volver al editor</a>
      </div>
      <PostView p={snap} l={l} related={[]} rate={36.6243} preview />
    </>
  );
}
