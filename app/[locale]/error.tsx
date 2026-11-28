'use client';
// Falla de conexión o de carga (distinta de «Sin coincidencias» y de 404).
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="wrap page narrow-page">
      <h1>No pudimos cargar esta página</h1>
      <p lang="en" className="muted">We couldn&apos;t load this page.</p>
      <p>Revisá tu conexión e intentá de nuevo.</p>
      <p className="row-wrap">
        <button className="btn btn-sea" onClick={() => reset()}>Reintentar · Try again</button>
        <a className="btn btn-outline" href="/">Inicio · Home</a>
      </p>
    </main>
  );
}
