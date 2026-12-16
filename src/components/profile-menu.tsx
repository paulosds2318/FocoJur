'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { THEME_KEY, type Theme } from '@/lib/theme';
import { openTour } from './tour';
import { ConfirmButton } from './confirm-button';

const THEMES: { id: Theme; label: string; path: string }[] = [
  { id: 'light', label: 'Claro', path: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 8a4 4 0 100 8 4 4 0 000-8z' },
  { id: 'dark', label: 'Escuro', path: 'M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z' },
  { id: 'auto', label: 'Sistema', path: 'M3 5h18v11H3zM8 20h8M12 16v4' },
];

function initials(name: string) {
  const p = name.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '?';
}

/** Perfil no topo: nome, perfil de acesso e avatar; ao clicar abre o menu com e-mail, tema (claro, escuro, sistema) e Sair. */
export function ProfileMenu({ name, email, role, signOutAction }: { name: string; email: string; role: string; signOutAction: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>('auto');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { setTheme((document.documentElement.dataset.theme as Theme) ?? 'auto'); }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const pick = (t: Theme) => {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem(THEME_KEY, t); } catch { /* vale só nesta sessão */ }
    setTheme(t);
  };
  const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu" aria-label="Menu do perfil" data-tour="perfil"
        className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-1 hover:bg-surface-2">
        <span className="hidden flex-col items-end leading-tight sm:flex">
          <span className="text-xs font-bold uppercase tracking-wide text-text-muted">{role}</span>
          <span className="text-base font-extrabold">{name}</span>
        </span>
        <span className="flex size-11 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-white" aria-hidden="true">{initials(name)}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="text-text-muted" {...stroke}><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-[min(18.5rem,calc(100vw-2rem))] rounded-card border border-border bg-surface p-3 shadow-[0_12px_40px_rgba(0,0,0,0.25)]">
          <div className="border-b border-border px-2 pb-3">
            <div className="text-sm font-extrabold">{name}</div>
            <div className="break-all text-xs text-text-muted">{email}</div>
          </div>
          <Link href="/conta" role="menuitem" onClick={() => setOpen(false)} className="mt-2 flex min-h-10 items-center gap-3 rounded-control px-2 text-sm font-bold text-text no-underline hover:bg-surface-2 hover:no-underline">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...stroke}><path d="M16 19v-1a4 4 0 00-4-4H8a4 4 0 00-4 4v1M10 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7z" /></svg>
            Minha conta
          </Link>
          <Link href="/ajuda" role="menuitem" onClick={() => setOpen(false)} className="flex min-h-10 items-center gap-3 rounded-control px-2 text-sm font-bold text-text no-underline hover:bg-surface-2 hover:no-underline">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...stroke}><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.2M12 17h.01" /></svg>
            Central de ajuda
          </Link>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); openTour(); }} className="flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-control px-2 text-sm font-bold text-text hover:bg-surface-2">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...stroke}><path d="M3 11l18-8-8 18-2-8z" /></svg>
            Tour guiado
          </button>
          <div className="px-2 pb-2 pt-3 text-[11px] font-extrabold uppercase tracking-widest text-text-muted">Tema</div>
          <div className="grid grid-cols-3 gap-2 pb-3" role="group" aria-label="Tema">
            {THEMES.map((t) => (
              <button key={t.id} type="button" onClick={() => pick(t.id)} aria-pressed={theme === t.id}
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-1 py-2.5 text-xs font-extrabold ${theme === t.id ? 'border-primary bg-danger-bg text-primary' : 'border-border text-text-muted hover:bg-surface-2 hover:text-text'}`}>
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...stroke}><path d={t.path} /></svg>
                {t.label}
              </button>
            ))}
          </div>
          <form action={signOutAction} className="border-t border-border pt-2">
            <ConfirmButton role="menuitem" title="Sair da conta?" message="Você precisará entrar de novo para voltar ao FocoJur." confirmLabel="Sair" className="flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-control px-2 text-sm font-bold text-text hover:bg-surface-2">
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...stroke}><path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9" /></svg>
              Sair
            </ConfirmButton>
          </form>
        </div>
      )}
    </div>
  );
}
