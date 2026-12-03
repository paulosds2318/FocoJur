'use client';

import { useEffect, useState } from 'react';
import { THEME_KEY, type Theme } from '@/lib/theme';

const OPTIONS: { id: Theme; label: string }[] = [{ id: 'light', label: 'Claro' }, { id: 'dark', label: 'Escuro' }, { id: 'auto', label: 'Sistema' }];

/** Tema da interface (vale neste navegador). */
export function ThemePicker() {
  const [theme, setTheme] = useState<Theme>('auto');
  useEffect(() => { setTheme((document.documentElement.dataset.theme as Theme) ?? 'auto'); }, []);
  const pick = (t: Theme) => {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem(THEME_KEY, t); } catch { /* vale só nesta sessão */ }
    setTheme(t);
  };
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Tema">
      {OPTIONS.map((o) => (
        <button key={o.id} type="button" onClick={() => pick(o.id)} aria-pressed={theme === o.id}
          className={`min-h-10 cursor-pointer rounded-control border px-4 text-sm font-extrabold ${theme === o.id ? 'border-primary bg-danger-bg text-primary' : 'border-border text-text-muted hover:bg-surface-2 hover:text-text'}`}>{o.label}</button>
      ))}
    </div>
  );
}
