import Link from 'next/link';
import { requireUser } from '@/lib/auth/session';
import { AUDIENCE_TITLE, canSee, HELP_AREAS, HELP_FAQ, type Audience } from '@/lib/help-content';
import { TourButton } from './tour-button';

export const metadata = { title: 'Central de ajuda · FocoJur' };

const pill = 'inline-flex min-h-9 items-center rounded-full border border-input-border bg-surface px-3.5 text-sm font-bold text-soft no-underline hover:text-text';

export default async function AjudaPage() {
  const session = await requireUser();
  const role = session.user.role ?? '';
  const areas = HELP_AREAS.filter((a) => canSee(role, a.audience));
  const groups = (['all', 'staff', 'admin'] as Audience[]).map((g) => ({ g, list: areas.filter((a) => (a.audience ?? 'all') === g) })).filter((x) => x.list.length > 0);
  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[28px] font-extrabold">Central de ajuda</h1>
          <p className="max-w-3xl text-[15px] text-text-muted">Tudo o que o FocoJur faz e, tão importante quanto, o que ele não faz. Em dúvida sobre uma regra, fale com o admin do Jurídico.</p>
        </div>
        <TourButton />
      </header>

      <nav aria-label="Áreas da ajuda" className="flex flex-wrap gap-2">
        {areas.map((a) => <a key={a.id} href={`#${a.id}`} className={pill}>{a.title}</a>)}
        <a href="#duvidas" className={pill}>Dúvidas frequentes</a>
      </nav>

      <section className="card flex flex-col gap-2 p-5" aria-label="Princípios">
        <h2 className="text-lg font-extrabold">Em três linhas</h2>
        <ul className="list-disc pl-5 text-sm leading-relaxed">
          <li><strong>O sistema busca e organiza; as pessoas decidem.</strong> A IA resume e sugere, mas nunca cria tarefa, ignora publicação nem confirma processo sozinha.</li>
          <li><strong>O prazo é calculado pelo sistema</strong> (dias úteis e feriados cadastrados), com a base legal à vista para você conferir.</li>
          <li><strong>Tudo fica registrado:</strong> quem fez o quê e quando aparece na Auditoria.</li>
        </ul>
      </section>

      {groups.map((x) => (
        <div key={x.g} className="flex flex-col gap-5">
          <h2 className="mt-2 text-xs font-extrabold uppercase tracking-widest text-text-muted">{AUDIENCE_TITLE[x.g]}</h2>
        {x.list.map((a) => (
        <section key={a.id} id={a.id} className="card flex scroll-mt-28 flex-col gap-4 p-5" aria-labelledby={`h-${a.id}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id={`h-${a.id}`} className="text-lg font-extrabold">{a.title}</h2>
            {a.href && <Link className="text-sm font-bold" href={a.href}>Abrir a tela</Link>}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2 rounded-control bg-ok-bg px-4 py-3">
              <h3 className="text-sm font-extrabold text-ok">O que faz</h3>
              <ul className="list-disc pl-5 text-sm leading-relaxed">{a.does.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
            <div className="flex flex-col gap-2 rounded-control bg-warn-bg px-4 py-3">
              <h3 className="text-sm font-extrabold text-warn">O que não faz</h3>
              {a.doesNot?.length ? <ul className="list-disc pl-5 text-sm leading-relaxed">{a.doesNot.map((t) => <li key={t}>{t}</li>)}</ul> : <p className="text-sm text-text-muted">Sem limites a destacar aqui.</p>}
            </div>
          </div>
        </section>
      ))}
        </div>
      ))}

      <section id="duvidas" className="card flex scroll-mt-28 flex-col gap-3 p-5" aria-labelledby="h-duvidas">
        <h2 id="h-duvidas" className="text-lg font-extrabold">Dúvidas frequentes</h2>
        <div className="flex flex-col">
          {HELP_FAQ.map((f) => (
            <details key={f.q} className="border-t border-border py-3">
              <summary className="cursor-pointer text-sm font-extrabold">{f.q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
