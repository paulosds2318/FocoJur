'use client';

import { MENU_KEY } from '@/lib/theme';

function setMenu(collapsed: boolean) {
  document.documentElement.dataset.menu = collapsed ? 'collapsed' : 'open';
  try { localStorage.setItem(MENU_KEY, collapsed ? 'collapsed' : 'open'); } catch { /* vale só nesta sessão */ }
}

/** Recolher o menu lateral (dentro do menu) e reabrir (botão no canto superior esquerdo). A escolha fica guardada neste navegador. */
export function MenuToggle({ mode }: { mode: 'collapse' | 'expand' }) {
  if (mode === 'collapse') {
    return (
      <button type="button" onClick={() => setMenu(true)} title="Recolher o menu para ver mais da tela" aria-label="Recolher menu"
        className="ml-auto hidden size-9 cursor-pointer items-center justify-center rounded-[10px] border border-border bg-surface text-lg font-extrabold text-text-muted hover:bg-surface-2 hover:text-text md:inline-flex">«</button>
    );
  }
  return (
    <button type="button" onClick={() => setMenu(false)} title="Mostrar o menu" aria-label="Mostrar menu"
      className="menu-open absolute left-4 top-4 z-40 h-10 cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-extrabold text-text shadow-sm hover:bg-surface-2">
      <span aria-hidden="true">☰</span> Menu
    </button>
  );
}
