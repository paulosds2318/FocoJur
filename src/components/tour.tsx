'use client';

import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { canSee, TOUR_STEPS } from '@/lib/help-content';

export const TOUR_EVENT = 'focojur:tour';

/** Abre o tour guiado de qualquer lugar (menu do perfil, Central de ajuda). */
export const openTour = () => window.dispatchEvent(new Event(TOUR_EVENT));

const CARD_W = 352;
const GAP = 16;
type Box = { top: number; left: number; width: number; height: number };

/**
 * Tour de boas-vindas: abre sozinho no primeiro acesso de cada pessoa (autoOpen) e pode ser reaberto quando quiser.
 * Cada passo destaca o item do menu (ou o perfil) e mostra o cartão ao lado; sem item, o cartão fica no centro.
 * Concluir ou pular grava no servidor que a pessoa já viu; depois disso não abre mais sozinho.
 */
export function Tour({ autoOpen, finish, role }: { autoOpen: boolean; finish: () => Promise<void>; role: string }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const steps = TOUR_STEPS.filter((t) => canSee(role, t.audience));
  const last = steps.length - 1;
  const s = steps[step];

  useEffect(() => {
    const start = () => { setStep(0); setOpen(true); };
    window.addEventListener(TOUR_EVENT, start);
    // 'focojur-tour-off' no navegador impede a abertura automática (usado nos testes de ponta a ponta, que entram com usuários novos)
    let off = false;
    try { off = localStorage.getItem('focojur-tour-off') === '1'; } catch { /* sem armazenamento: abre normal */ }
    if (autoOpen && !off) start();
    return () => window.removeEventListener(TOUR_EVENT, start);
  }, [autoOpen]);

  const close = useCallback(() => { setOpen(false); if (autoOpen) void finish(); }, [autoOpen, finish]);

  // mede o item destacado (se estiver visível na tela); o menu pode estar recolhido ou escondido no celular
  const measure = useCallback(() => {
    const el = s.target ? document.querySelector<HTMLElement>(`[data-tour="${s.target}"]`) : null;
    const r = el?.getBoundingClientRect();
    setBox(r && r.width > 0 && r.height > 0 ? { top: r.top, left: r.left, width: r.width, height: r.height } : null);
  }, [s.target]);

  useLayoutEffect(() => {
    if (!open) return;
    document.querySelector<HTMLElement>(`[data-tour="${s.target}"]`)?.scrollIntoView?.({ block: 'nearest' });
    measure();
  }, [open, step, s.target, measure]);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('resize', measure);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('keydown', esc); };
  }, [open, measure, close]);

  if (!open) return null;

  // posição do cartão: à direita do item (menu lateral); se o item está na metade direita (perfil), abaixo dele
  const vw = typeof window === 'undefined' ? 1200 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 800 : window.innerHeight;
  const card: React.CSSProperties = { width: `min(${CARD_W}px, calc(100vw - 2rem))` };
  if (!box) { card.left = '50%'; card.top = '50%'; card.transform = 'translate(-50%, -50%)'; }
  else if (box.left > vw / 2) { card.left = Math.max(16, box.left + box.width - CARD_W); card.top = box.top + box.height + GAP; }
  else { card.left = Math.min(box.left + box.width + GAP, Math.max(16, vw - CARD_W - 16)); card.top = Math.min(Math.max(16, box.top - 12), Math.max(16, vh - 260)); }

  return (
    <div className="fixed inset-0 z-[100] print:hidden" role="dialog" aria-modal="true" aria-label="Tour guiado">
      {/* fundo escuro; com item destacado, o "buraco" é a própria sombra do destaque */}
      {box ? (
        <div aria-hidden="true" className="pointer-events-none fixed rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.5)] ring-4 ring-white/80"
          style={{ top: box.top - 4, left: box.left - 4, width: box.width + 8, height: box.height + 8 }} />
      ) : <div aria-hidden="true" className="fixed inset-0 bg-black/50" />}
      <div className="absolute inset-0" onClick={close} aria-hidden="true" />
      <div style={card} className="fixed flex flex-col gap-3 rounded-[20px] border border-border bg-surface p-6 text-text shadow-[0_12px_40px_rgba(0,0,0,0.35)]">
        <div className="flex items-start justify-between gap-3">
          <span className="text-sm font-extrabold uppercase tracking-wide text-link">Tour · {step + 1} de {steps.length}</span>
          <button type="button" className="-mr-1 -mt-1 cursor-pointer rounded-full px-2 py-1 text-lg leading-none text-text-muted hover:bg-surface-2 hover:text-text" onClick={close} aria-label="Fechar o tour">✕</button>
        </div>
        <h2 className="text-xl font-extrabold">{s.title}</h2>
        <p className="text-[15px] leading-relaxed text-soft">{s.text}</p>
        <Link className="text-sm font-extrabold" href={s.help ? `/ajuda#${s.help}` : '/ajuda'} onClick={close}>Ler na ajuda →</Link>
        <div className="flex gap-1.5 pt-1" aria-hidden="true">
          {steps.map((_, i) => <span key={i} className={`h-1.5 rounded-full ${i === step ? 'w-5 bg-link' : 'w-1.5 bg-surface-3'}`} />)}
        </div>
        <div className="flex items-center justify-between gap-3 pt-1">
          <button type="button" className="cursor-pointer text-sm font-extrabold text-text-muted hover:text-text" onClick={close}>{step === last ? 'Fechar' : 'Pular tour'}</button>
          <div className="flex gap-2">
            {step > 0 && <button type="button" className="btn-secondary" onClick={() => setStep(step - 1)}>Voltar</button>}
            {step < last ? <button type="button" className="btn" onClick={() => setStep(step + 1)}>Próximo →</button> : <button type="button" className="btn" onClick={close}>Concluir</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
