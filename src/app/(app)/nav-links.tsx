'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Itens entram aqui conforme cada marco é entregue (ver docs/ROADMAP.md).
const ICON: Record<string, string> = {
  '/inicio': 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  '/caixa-entrada': 'M4 13l2-8h12l2 8M4 13v6h16v-6M4 13h5l1 2h4l1-2h5',
  '/triagem': 'M4 5h16l-6 8v6l-4-2v-4z',
  '/publicacoes': 'M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4',
  '/tarefas': 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  '/processos': 'M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6',
  '/procon': 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
  '/paineis': 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  '/conectores': 'M9 7V3M15 7V3M7 7h10v5a5 5 0 01-10 0zM12 17v4',
  '/admin/listas': 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  '/admin/importacao': 'M12 4v11M7 10l5 5 5-5M5 20h14',
  '/admin/feriados': 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  '/admin/monitoramento': 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
  '/admin/usuarios': 'M16 19v-1a4 4 0 00-4-4H8a4 4 0 00-4 4v1M10 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM20 19v-1a4 4 0 00-3-3.9',
  '/admin/auditoria': 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 10h6M9 14h4',
  '/admin/ia': 'M12 3v3M12 18v3M3 12h3M18 12h3M7 7l2 2M15 15l2 2M17 7l-2 2M9 15l-2 2M9 9h6v6H9z',
  '/admin/ia/custos': 'M12 3v18M16 7.5c0-1.4-1.8-2.5-4-2.5s-4 1.1-4 2.5S10 10 12 10.5s4 1.1 4 2.5-1.8 2.5-4 2.5-4-1.1-4-2.5',
};

const items = [
  { href: '/inicio', label: 'Início' },
  { href: '/caixa-entrada', label: 'Caixa de entrada' },
  { href: '/triagem', label: 'Distribuições' },
  { href: '/publicacoes', label: 'Publicações' },
  { href: '/tarefas', label: 'Tarefas e prazos' },
  { href: '/processos', label: 'Processos' },
  { href: '/procon', label: 'Procon' },
  { href: '/paineis', label: 'Painéis' },
  { href: '/conectores', label: 'Conectores' },
];
// advogado(a) e admin: configuração do dia a dia. Só admin: usuários, auditoria e IA (modelos e custos).
const staffItems = [
  { href: '/admin/listas', label: 'Listas oficiais' },
  { href: '/admin/importacao', label: 'Importação da base' },
  { href: '/admin/feriados', label: 'Feriados' },
  { href: '/admin/monitoramento', label: 'Monitoramento' },
];
const adminOnlyItems = [
  { href: '/admin/usuarios', label: 'Usuários' },
  { href: '/admin/auditoria', label: 'Auditoria' },
  { href: '/admin/ia', label: 'Modelos de IA' },
  { href: '/admin/ia/custos', label: 'Custos de IA' },
];

export function NavLinks({ role, badges = {} }: { role: 'admin' | 'lawyer' | 'viewer'; badges?: Record<string, number> }) {
  const path = usePathname();
  const adminItems = role === 'admin' ? [...adminOnlyItems.slice(0, 2), ...staffItems, ...adminOnlyItems.slice(2)] : role === 'lawyer' ? staffItems : [];
  const all = [...items, ...adminItems];
  // o item ativo é o de href mais longo que casa com a rota (evita marcar /admin/ia dentro de /admin/ia/custos)
  const active = all
    .filter((i) => path === i.href || path.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const render = (list: typeof items) =>
    list.map((i) => (
      <Link key={i.href} href={i.href} className="nav-link" data-tour={i.href} title={i.label} aria-current={active === i.href ? 'page' : undefined}>
        <svg className="size-[18px] shrink-0 mr-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[i.href] ?? 'M5 12h14'} /></svg>
        <span className="nav-label">{i.label}</span>
        {badges[i.href] ? <span className={`nav-badge badge ml-auto ${active === i.href ? 'bg-surface text-danger' : 'b-red'}`}>{badges[i.href]}</span> : null}
      </Link>
    ));
  return (
    <>
      {render(items)}
      {adminItems.length > 0 && (
        <>
          <div className="menu-group px-3.5 pb-1.5 pt-4 text-[11px] font-extrabold uppercase tracking-widest text-text-muted">{role === 'admin' ? 'Administração' : 'Configurações'}</div>
          {render(adminItems)}
        </>
      )}
    </>
  );
}
