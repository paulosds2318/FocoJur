'use client';

import { MENU_KEY } from '@/lib/theme';

/** "Recolher menu" no rodapé do menu lateral: troca entre o menu completo e a faixa só de ícones. A escolha vale só enquanto a aba estiver aberta: ao abrir o sistema de novo, o menu começa aberto. */
export function MenuToggle() {
  const toggle = () => {
    const collapsed = document.documentElement.dataset.menu !== 'collapsed';
    document.documentElement.dataset.menu = collapsed ? 'collapsed' : 'open';
    try { sessionStorage.setItem(MENU_KEY, collapsed ? 'collapsed' : 'open'); } catch { /* vale só nesta sessão */ }
  };
  return (
    <button type="button" onClick={toggle} title="Recolher ou expandir o menu" aria-label="Recolher ou expandir o menu"
      className="menu-foot-btn hidden min-h-10 cursor-pointer items-center gap-3 rounded-control px-3.5 text-sm font-bold text-soft hover:bg-surface-2 hover:text-text md:flex">
      <svg className="menu-chevron size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16M15 9l-3 3 3 3" /></svg>
      <span className="nav-label">Recolher menu</span>
    </button>
  );
}
