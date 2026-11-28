'use client';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { sb } from '@/lib/db-browser';

function Recover() {
  const sp = useSearchParams();
  const router = useRouter();
  const step = sp.get('step');
  const [email, setEmail] = useState('');
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [msg, setMsg] = useState<string | null>(sp.get('error') ? 'El enlace venció o ya se usó. Pedí uno nuevo.' : null);
  const [busy, setBusy] = useState(false);

  async function request(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    await sb().auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/admin/auth/callback` });
    setBusy(false);
    // Mismo mensaje exista o no la cuenta: no revela quién es el propietario.
    setMsg('Si el correo corresponde a la cuenta del propietario, vas a recibir un enlace para crear una nueva contraseña.');
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (p1.length < 12) return setMsg('Usá al menos 12 caracteres.');
    if (p1 !== p2) return setMsg('Las contraseñas no coinciden.');
    setBusy(true);
    const { error } = await sb().auth.updateUser({ password: p1 });
    setBusy(false);
    if (error) return setMsg('No se pudo actualizar. Pedí un enlace nuevo.');
    router.replace('/admin');
  }

  return (
    <main id="main" className="login-box">
      <h1>{step === 'nueva' ? 'Nueva contraseña' : 'Recuperar acceso'}</h1>
      {step === 'nueva' ? (
        <form onSubmit={save}>
          <label className="field"><span>Nueva contraseña</span><input type="password" autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)} required /></label>
          <label className="field"><span>Repetila</span><input type="password" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} required /></label>
          {msg && <p className="notice" role="alert">{msg}</p>}
          <button className="btn btn-sea" disabled={busy}>Guardar</button>
        </form>
      ) : (
        <form onSubmit={request}>
          <label className="field"><span>Correo del propietario</span><input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          {msg && <p className="notice" role="status">{msg}</p>}
          <button className="btn btn-sea" disabled={busy}>Enviar enlace</button>
        </form>
      )}
      <p className="small"><a href="/admin/login">Volver a ingresar</a></p>
    </main>
  );
}

export default function Page() {
  return <Suspense><Recover /></Suspense>;
}
