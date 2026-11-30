'use client';
// Asistente para pedir una reserva o cita. No confirma disponibilidad ni reserva nada:
// arma una solicitud ordenada que el visitante envía por WhatsApp a la central de Guide.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CONTACT, waLink } from '@/lib/core';
import type { Locale } from '@/lib/i18n';

type Kind = 'stay' | 'table' | 'tour' | 'other';
type Step = 'kind' | 'business' | 'date' | 'time' | 'people' | 'name' | 'notes' | 'done';

const S: Record<Locale, Record<string, string>> = {
  es: { open: 'Agendar', title: 'Asistente de reservas', close: 'Cerrar', hi: '¡Hola! Te ayudo a pedir una reserva o cita en San Juan del Sur. ¿Qué querés agendar?', stay: 'Hospedaje', table: 'Mesa en un restaurante', tour: 'Experiencia o tour', other: 'Otra cita', bizHere: '¿Es en {name}?', yes: 'Sí', other2: 'Otro negocio', biz: '¿En qué negocio? Si todavía no sabés, te recomendamos opciones.', bizPh: 'Nombre del negocio', skip: 'Recomiéndenme', dateStay: '¿Qué fechas? Llegada y salida.', date: '¿Para qué día?', in: 'Llegada', out: 'Salida', time: '¿A qué hora, más o menos?', people: '¿Para cuántas personas?', name: '¿A nombre de quién?', namePh: 'Tu nombre', notes: '¿Algo más que debamos saber? (opcional)', notesPh: 'Ej.: celebración, alergias, mascota…', next: 'Continuar', noNotes: 'Nada más', summary: 'Listo. Esta es tu solicitud:', send: 'Enviar solicitud por WhatsApp', note: 'Es una solicitud, no una reserva confirmada. Guide San Juan del Sur consulta la disponibilidad con el negocio y te responde.', copy: 'Copiar mensaje', copied: 'Copiado', restart: 'Empezar de nuevo', direct: 'Prefiero escribir directo', msgHead: 'Hola, Guide San Juan del Sur. Quiero solicitar una reserva.', fKind: 'Tipo', fBiz: 'Negocio', fBizAny: 'Necesito recomendaciones', fDates: 'Fechas', fDate: 'Fecha', fTime: 'Hora', fPeople: 'Personas', fName: 'Nombre', fNotes: 'Notas', fFrom: 'Desde', errDate: 'Elegí una fecha válida.', errOut: 'La salida tiene que ser después de la llegada.', errName: 'Escribí un nombre.' },
  en: { open: 'Book', title: 'Booking assistant', close: 'Close', hi: "Hi! I'll help you request a booking or appointment in San Juan del Sur. What would you like to book?", stay: 'Place to stay', table: 'Restaurant table', tour: 'Experience or tour', other: 'Other appointment', bizHere: 'Is it at {name}?', yes: 'Yes', other2: 'Another business', biz: "Which business? If you're not sure yet, we'll suggest options.", bizPh: 'Business name', skip: 'Suggest options', dateStay: 'Which dates? Check-in and check-out.', date: 'Which day?', in: 'Check-in', out: 'Check-out', time: 'Around what time?', people: 'For how many people?', name: 'Under what name?', namePh: 'Your name', notes: 'Anything else we should know? (optional)', notesPh: 'e.g. celebration, allergies, pet…', next: 'Continue', noNotes: "That's all", summary: "Done. Here's your request:", send: 'Send request on WhatsApp', note: "This is a request, not a confirmed booking. Guide San Juan del Sur checks availability with the business and gets back to you.", copy: 'Copy message', copied: 'Copied', restart: 'Start over', direct: "I'd rather write directly", msgHead: 'Hello, Guide San Juan del Sur. I would like to request a booking.', fKind: 'Type', fBiz: 'Business', fBizAny: 'I need recommendations', fDates: 'Dates', fDate: 'Date', fTime: 'Time', fPeople: 'People', fName: 'Name', fNotes: 'Notes', fFrom: 'From', errDate: 'Choose a valid date.', errOut: 'Check-out must be after check-in.', errName: 'Please enter a name.' },
  fr: { open: 'Réserver', title: 'Assistant de réservation', close: 'Fermer', hi: 'Bonjour ! Je vous aide à demander une réservation ou un rendez-vous à San Juan del Sur. Que souhaitez-vous réserver ?', stay: 'Hébergement', table: 'Table au restaurant', tour: 'Expérience ou excursion', other: 'Autre rendez-vous', bizHere: 'Est-ce chez {name} ?', yes: 'Oui', other2: 'Un autre établissement', biz: "Quel établissement ? Si vous ne savez pas encore, nous vous proposerons des options.", bizPh: "Nom de l'établissement", skip: 'Proposez-moi', dateStay: 'Quelles dates ? Arrivée et départ.', date: 'Pour quel jour ?', in: 'Arrivée', out: 'Départ', time: 'Vers quelle heure ?', people: 'Pour combien de personnes ?', name: 'À quel nom ?', namePh: 'Votre nom', notes: 'Autre chose à savoir ? (facultatif)', notesPh: 'Ex. : anniversaire, allergies, animal…', next: 'Continuer', noNotes: "C'est tout", summary: 'Voilà votre demande :', send: 'Envoyer la demande sur WhatsApp', note: "Il s'agit d'une demande, pas d'une réservation confirmée. Guide San Juan del Sur vérifie la disponibilité avec l'établissement et vous répond.", copy: 'Copier le message', copied: 'Copié', restart: 'Recommencer', direct: 'Je préfère écrire directement', msgHead: 'Bonjour, Guide San Juan del Sur. Je souhaite demander une réservation.', fKind: 'Type', fBiz: 'Établissement', fBizAny: "J'ai besoin de recommandations", fDates: 'Dates', fDate: 'Date', fTime: 'Heure', fPeople: 'Personnes', fName: 'Nom', fNotes: 'Remarques', fFrom: 'Du', errDate: 'Choisissez une date valide.', errOut: "Le départ doit être après l'arrivée.", errName: 'Indiquez un nom.' },
  de: { open: 'Buchen', title: 'Buchungsassistent', close: 'Schließen', hi: 'Hallo! Ich helfe dir, eine Reservierung oder einen Termin in San Juan del Sur anzufragen. Was möchtest du buchen?', stay: 'Unterkunft', table: 'Tisch im Restaurant', tour: 'Erlebnis oder Tour', other: 'Anderer Termin', bizHere: 'Bei {name}?', yes: 'Ja', other2: 'Anderer Betrieb', biz: 'Bei welchem Betrieb? Wenn du es noch nicht weißt, schlagen wir dir Optionen vor.', bizPh: 'Name des Betriebs', skip: 'Vorschläge bitte', dateStay: 'Welche Daten? Anreise und Abreise.', date: 'Für welchen Tag?', in: 'Anreise', out: 'Abreise', time: 'Ungefähr um wie viel Uhr?', people: 'Für wie viele Personen?', name: 'Auf welchen Namen?', namePh: 'Dein Name', notes: 'Sonst noch etwas? (optional)', notesPh: 'z. B. Feier, Allergien, Haustier…', next: 'Weiter', noNotes: 'Das ist alles', summary: 'Fertig. Das ist deine Anfrage:', send: 'Anfrage per WhatsApp senden', note: 'Das ist eine Anfrage, keine bestätigte Buchung. Guide San Juan del Sur prüft die Verfügbarkeit beim Betrieb und meldet sich.', copy: 'Nachricht kopieren', copied: 'Kopiert', restart: 'Neu beginnen', direct: 'Lieber direkt schreiben', msgHead: 'Hallo, Guide San Juan del Sur. Ich möchte eine Reservierung anfragen.', fKind: 'Art', fBiz: 'Betrieb', fBizAny: 'Ich brauche Empfehlungen', fDates: 'Daten', fDate: 'Datum', fTime: 'Uhrzeit', fPeople: 'Personen', fName: 'Name', fNotes: 'Hinweise', fFrom: 'Ab', errDate: 'Wähle ein gültiges Datum.', errOut: 'Die Abreise muss nach der Anreise liegen.', errName: 'Bitte gib einen Namen ein.' },
  it: { open: 'Prenota', title: 'Assistente prenotazioni', close: 'Chiudi', hi: 'Ciao! Ti aiuto a richiedere una prenotazione o un appuntamento a San Juan del Sur. Cosa vuoi prenotare?', stay: 'Alloggio', table: 'Tavolo al ristorante', tour: 'Esperienza o tour', other: 'Altro appuntamento', bizHere: 'È da {name}?', yes: 'Sì', other2: "Un'altra attività", biz: 'In quale attività? Se non lo sai ancora, ti suggeriamo delle opzioni.', bizPh: "Nome dell'attività", skip: 'Suggeritemi voi', dateStay: 'Quali date? Arrivo e partenza.', date: 'Per quale giorno?', in: 'Arrivo', out: 'Partenza', time: 'Più o meno a che ora?', people: 'Per quante persone?', name: 'A che nome?', namePh: 'Il tuo nome', notes: "Altro da sapere? (facoltativo)", notesPh: 'Es.: festa, allergie, animale…', next: 'Continua', noNotes: 'Nient’altro', summary: 'Ecco la tua richiesta:', send: 'Invia la richiesta su WhatsApp', note: "È una richiesta, non una prenotazione confermata. Guide San Juan del Sur verifica la disponibilità con l'attività e ti risponde.", copy: 'Copia messaggio', copied: 'Copiato', restart: 'Ricomincia', direct: 'Preferisco scrivere direttamente', msgHead: 'Ciao, Guide San Juan del Sur. Vorrei richiedere una prenotazione.', fKind: 'Tipo', fBiz: 'Attività', fBizAny: 'Ho bisogno di consigli', fDates: 'Date', fDate: 'Data', fTime: 'Ora', fPeople: 'Persone', fName: 'Nome', fNotes: 'Note', fFrom: 'Dal', errDate: 'Scegli una data valida.', errOut: "La partenza deve essere dopo l'arrivo.", errName: 'Inserisci un nome.' },
  pt: { open: 'Agendar', title: 'Assistente de reservas', close: 'Fechar', hi: 'Olá! Eu ajudo você a pedir uma reserva ou um horário em San Juan del Sur. O que você quer agendar?', stay: 'Hospedagem', table: 'Mesa em restaurante', tour: 'Experiência ou passeio', other: 'Outro agendamento', bizHere: 'É em {name}?', yes: 'Sim', other2: 'Outro negócio', biz: 'Em qual negócio? Se ainda não sabe, sugerimos opções.', bizPh: 'Nome do negócio', skip: 'Quero sugestões', dateStay: 'Quais datas? Entrada e saída.', date: 'Para que dia?', in: 'Entrada', out: 'Saída', time: 'Mais ou menos a que horas?', people: 'Para quantas pessoas?', name: 'Em nome de quem?', namePh: 'Seu nome', notes: 'Algo mais que devemos saber? (opcional)', notesPh: 'Ex.: comemoração, alergias, pet…', next: 'Continuar', noNotes: 'Só isso', summary: 'Pronto. Esta é sua solicitação:', send: 'Enviar solicitação pelo WhatsApp', note: 'É uma solicitação, não uma reserva confirmada. O Guide San Juan del Sur verifica a disponibilidade com o negócio e responde você.', copy: 'Copiar mensagem', copied: 'Copiado', restart: 'Começar de novo', direct: 'Prefiro escrever direto', msgHead: 'Olá, Guide San Juan del Sur. Quero solicitar uma reserva.', fKind: 'Tipo', fBiz: 'Negócio', fBizAny: 'Preciso de recomendações', fDates: 'Datas', fDate: 'Data', fTime: 'Horário', fPeople: 'Pessoas', fName: 'Nome', fNotes: 'Observações', fFrom: 'De', errDate: 'Escolha uma data válida.', errOut: 'A saída deve ser depois da entrada.', errName: 'Escreva um nome.' },
};

const DL: Record<Locale, string> = { es: 'es-NI', en: 'en-US', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', pt: 'pt-BR' };
/** Hoy en America/Managua (UTC-6). */
const today = () => new Date(Date.now() - 6 * 3_600_000).toISOString().slice(0, 10);

type Data = { kind?: Kind; business?: string; anyBiz?: boolean; date?: string; out?: string; time?: string; people?: string; name?: string; notes?: string };

/** Mensaje de la solicitud; waLink lo codifica para WhatsApp. */
export function bookingMessage(l: Locale, d: Data, pageUrl?: string) {
  const s = S[l]; const fmt = (v?: string) => (v ? new Date(v + 'T12:00:00Z').toLocaleDateString(DL[l], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
  const rows = [
    s.msgHead,
    `• ${s.fKind}: ${d.kind ? s[d.kind] : ''}`,
    `• ${s.fBiz}: ${d.anyBiz ? s.fBizAny : d.business}`,
    d.kind === 'stay' ? `• ${s.fDates}: ${fmt(d.date)} → ${fmt(d.out)}` : `• ${s.fDate}: ${fmt(d.date)}`,
    d.time ? `• ${s.fTime}: ${d.time}` : '',
    `• ${s.fPeople}: ${d.people}`,
    `• ${s.fName}: ${d.name}`,
    d.notes ? `• ${s.fNotes}: ${d.notes}` : '',
    pageUrl ? pageUrl : '',
  ];
  return rows.filter(Boolean).join('\n');
}

export default function ChatAgenda({ locale }: { locale: Locale }) {
  const s = S[locale];
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('kind');
  const [d, setD] = useState<Data>({});
  const [here, setHere] = useState<{ name: string; url: string; wa?: string } | null>(null);
  const [draft, setDraft] = useState({ a: '', b: '' });
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // En una ficha, el negocio actual se ofrece primero.
    const el = document.querySelector<HTMLElement>('[data-chat-business]');
    setHere(el ? { name: el.dataset.chatBusiness!, url: location.href.split('?')[0], wa: el.dataset.chatWa } : null);
    panel.current?.querySelector<HTMLElement>('button, input, textarea')?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); launcher.current?.focus(); } };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);
  // Botones «Agendar» de las fichas abren este mismo asistente.
  useEffect(() => {
    const openIt = () => setOpen(true);
    window.addEventListener('guide:agenda', openIt);
    return () => window.removeEventListener('guide:agenda', openIt);
  }, []);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' }); }, [step, open]);

  const go = (patch: Partial<Data>, next: Step) => { setD((x) => ({ ...x, ...patch })); setErr(''); setDraft({ a: '', b: '' }); setStep(next); };
  const afterBiz = (): Step => 'date';
  const afterDate = (k?: Kind): Step => (k === 'stay' ? 'people' : 'time');
  const restart = () => { setD({}); setStep('kind'); setErr(''); setCopied(false); };
  const msg = useMemo(() => bookingMessage(locale, d, here && !d.anyBiz && d.business === here.name ? here.url : undefined), [locale, d, here]);

  // Historial como pares pregunta/respuesta, para que se lea como conversación.
  const qa: [string, string][] = [];
  if (d.kind) qa.push([s.hi, s[d.kind]]);
  if (d.business || d.anyBiz) qa.push([here ? s.bizHere.replace('{name}', here.name) : s.biz, d.anyBiz ? s.fBizAny : d.business!]);
  if (d.date) qa.push([d.kind === 'stay' ? s.dateStay : s.date, d.kind === 'stay' ? `${d.date} → ${d.out}` : d.date]);
  if (d.time) qa.push([s.time, d.time]);
  if (d.people) qa.push([s.people, d.people]);
  if (d.name) qa.push([s.name, d.name]);
  if (step === 'done' || d.notes) qa.push([s.notes, d.notes || s.noNotes]);

  const ask: Record<Step, string> = { kind: s.hi, business: here ? s.bizHere.replace('{name}', here.name) : s.biz, date: d.kind === 'stay' ? s.dateStay : s.date, time: s.time, people: s.people, name: s.name, notes: s.notes, done: s.summary };

  return (
    <>
      <button ref={launcher} type="button" className="chat-launcher" aria-expanded={open} aria-controls="chat-agenda" onClick={() => setOpen(!open)}>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18M8 14h3" /></svg>
        <span>{s.open}</span>
      </button>
      {open && (
        <div id="chat-agenda" ref={panel} className="chat-panel" role="dialog" aria-modal="false" aria-labelledby="chat-title">
          <header className="chat-head">
            <img src="/img/logo.png" width={40} height={40} alt="" />
            <div><strong id="chat-title">{s.title}</strong><small>Guide San Juan del Sur</small></div>
            <button type="button" className="chat-x" onClick={() => { setOpen(false); launcher.current?.focus(); }} aria-label={s.close}>×</button>
          </header>
          <div className="chat-log" ref={log} aria-live="polite">
            {qa.map(([q, a], i) => (
              <div key={i}><p className="bubble-bot">{q}</p><p className="bubble-me">{a}</p></div>
            ))}
            <p className="bubble-bot">{ask[step]}</p>
            {step === 'done' && <pre className="chat-summary">{msg}</pre>}
            {err && <p className="chat-err" role="alert">{err}</p>}
          </div>
          <div className="chat-input">
            {step === 'kind' && (
              <div className="chat-chips">
                {(['stay', 'table', 'tour', 'other'] as Kind[]).map((k) => <button key={k} type="button" onClick={() => go({ kind: k }, 'business')}>{s[k]}</button>)}
              </div>
            )}
            {step === 'business' && (here ? (
              <div className="chat-chips">
                <button type="button" onClick={() => go({ business: here.name, anyBiz: false }, afterBiz())}>{s.yes}</button>
                <button type="button" onClick={() => setHere(null)}>{s.other2}</button>
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); if (draft.a.trim()) go({ business: draft.a.trim(), anyBiz: false }, afterBiz()); }}>
                <input value={draft.a} onChange={(e) => setDraft({ ...draft, a: e.target.value })} placeholder={s.bizPh} aria-label={s.bizPh} maxLength={80} />
                <div className="chat-chips"><button type="submit" className="primary" disabled={!draft.a.trim()}>{s.next}</button><button type="button" onClick={() => go({ anyBiz: true, business: undefined }, afterBiz())}>{s.skip}</button></div>
              </form>
            ))}
            {step === 'date' && (
              <form onSubmit={(e) => {
                e.preventDefault();
                if (!draft.a || draft.a < today()) return setErr(s.errDate);
                if (d.kind === 'stay' && (!draft.b || draft.b <= draft.a)) return setErr(s.errOut);
                go({ date: draft.a, out: d.kind === 'stay' ? draft.b : undefined }, afterDate(d.kind));
              }}>
                <div className="chat-row">
                  <label>{d.kind === 'stay' ? s.in : s.fDate}<input type="date" min={today()} value={draft.a} onChange={(e) => setDraft({ ...draft, a: e.target.value })} required /></label>
                  {d.kind === 'stay' && <label>{s.out}<input type="date" min={draft.a || today()} value={draft.b} onChange={(e) => setDraft({ ...draft, b: e.target.value })} required /></label>}
                </div>
                <div className="chat-chips"><button type="submit" className="primary">{s.next}</button></div>
              </form>
            )}
            {step === 'time' && (
              <div className="chat-chips">
                {['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '19:30', '21:00'].map((h) => <button key={h} type="button" onClick={() => go({ time: h }, 'people')}>{h}</button>)}
              </div>
            )}
            {step === 'people' && (
              <div className="chat-chips">
                {['1', '2', '3', '4', '5', '6', '8+'].map((p) => <button key={p} type="button" onClick={() => go({ people: p }, 'name')}>{p}</button>)}
              </div>
            )}
            {step === 'name' && (
              <form onSubmit={(e) => { e.preventDefault(); if (!draft.a.trim()) return setErr(s.errName); go({ name: draft.a.trim() }, 'notes'); }}>
                <input value={draft.a} onChange={(e) => setDraft({ ...draft, a: e.target.value })} placeholder={s.namePh} aria-label={s.namePh} autoComplete="name" maxLength={60} />
                <div className="chat-chips"><button type="submit" className="primary">{s.next}</button></div>
              </form>
            )}
            {step === 'notes' && (
              <form onSubmit={(e) => { e.preventDefault(); go({ notes: draft.a.trim() || undefined }, 'done'); }}>
                <textarea rows={2} value={draft.a} onChange={(e) => setDraft({ ...draft, a: e.target.value })} placeholder={s.notesPh} aria-label={s.notes} maxLength={300} />
                <div className="chat-chips"><button type="submit" className="primary">{draft.a.trim() ? s.next : s.noNotes}</button></div>
              </form>
            )}
            {step === 'done' && (
              <div className="chat-done">
                <a className="btn btn-wa" href={waLink(msg, here && !d.anyBiz && d.business === here.name ? here.wa : undefined)} target="_blank" rel="noopener">{s.send}</a>
                <p className="small">{s.note}</p>
                <div className="chat-chips">
                  <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(`${CONTACT.display}\n\n${msg}`); setCopied(true); } catch { setCopied(false); } }}>{copied ? s.copied : s.copy}</button>
                  <button type="button" onClick={restart}>{s.restart}</button>
                </div>
              </div>
            )}
            {step !== 'done' && <a className="chat-direct small" href={waLink(S[locale].msgHead)} target="_blank" rel="noopener">{s.direct} · {CONTACT.display}</a>}
          </div>
        </div>
      )}
    </>
  );
}
