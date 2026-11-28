'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sb } from '@/lib/db-browser';

export default function NewPost() {
  const router = useRouter();
  const done = useRef(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    sb().from('posts').insert({ slugs: { es: `borrador-${Date.now().toString(36)}` }, title: { es: '' }, body: { es: '' } }).select('id').single().then(({ data, error }) => {
      if (error) setErr(error.message);
      else router.replace(`/admin/publicaciones/${data.id}`);
    });
  }, [router]);
  return err ? <p className="notice error" role="alert">{err}</p> : <p>Creando borrador…</p>;
}
