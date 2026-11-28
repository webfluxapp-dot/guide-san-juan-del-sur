'use client';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { sb } from '@/lib/db-browser';

function Login() {
  const router = useRouter();
  const sp = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(sp.get('expired') ? 'Tu sesión venció. Ingresá de nuevo para continuar.' : null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await sb().auth.signInWithPassword({ email, password });
    if (error) {
      setBusy(false);
      return setMsg(error.message.includes('fetch') ? 'Sin conexión con el servidor. Intentá de nuevo.' : 'Correo o contraseña incorrectos.');
    }
    const { data: ok } = await sb().rpc('is_admin');
    if (!ok) {
      await sb().auth.signOut();
      setBusy(false);
      return setMsg('Esta cuenta no tiene acceso al panel.');
    }
    const next = sp.get('next');
    router.replace(next && next.startsWith('/admin') ? next : '/admin');
    router.refresh();
  }

  return (
    <main id="main" className="login-box">
      <img src="/img/logo.png" width={120} height={118} alt="Guide San Juan del Sur" />
      <h1>Panel de administración</h1>
      <form onSubmit={submit}>
        <label className="field"><span>Correo</span><input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label className="field"><span>Contraseña</span><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {msg && <p className="notice" role="alert">{msg}</p>}
        <button className="btn btn-sea" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'}</button>
      </form>
      <p className="small"><a href="/admin/recuperar">¿Olvidaste tu contraseña?</a></p>
    </main>
  );
}

export default function Page() {
  return <Suspense><Login /></Suspense>;
}
