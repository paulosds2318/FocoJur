'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { TOUR_STEPS } from '@/lib/help-content';

export const TOUR_EVENT = 'focojur:tour';

/** Abre o tour guiado de qualquer lugar (menu do perfil, Central de ajuda). */
export const openTour = () => window.dispatchEvent(new Event(TOUR_EVENT));

/**
 * Tour de boas-vindas: abre sozinho no primeiro acesso de cada pessoa (autoOpen) e pode ser reaberto quando quiser.
 * Concluir ou pular grava no servidor que a pessoa já viu; depois disso não abre mais sozinho.
 */
export function Tour({ autoOpen, finish }: { autoOpen: boolean; finish: () => Promise<void> }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const last = TOUR_STEPS.length - 1;
  const s = TOUR_STEPS[step];

  useEffect(() => {
    const open = () => { setStep(0); if (!ref.current?.open) ref.current?.showModal(); };
    window.addEventListener(TOUR_EVENT, open);
    // 'focojur-tour-off' no navegador impede a abertura automática (usado nos testes de ponta a ponta, que entram com usuários novos)
    let off = false;
    try { off = localStorage.getItem('focojur-tour-off') === '1'; } catch { /* sem armazenamento: abre normal */ }
    if (autoOpen && !off) open();
    return () => window.removeEventListener(TOUR_EVENT, open);
  }, [autoOpen]);

  const close = () => { ref.current?.close(); if (autoOpen) void finish(); };

  return (
    <dialog ref={ref} aria-label="Tour guiado" onClick={(e) => { if (e.target === ref.current) close(); }} onCancel={close}
      className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-card border border-border bg-surface p-0 text-text shadow-[0_12px_40px_rgba(0,0,0,0.3)] backdrop:bg-black/50 print:hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
        <span className="text-xs font-extrabold uppercase tracking-widest text-text-muted">Tour guiado · {step + 1} de {TOUR_STEPS.length}</span>
        <button type="button" className="btn-ghost px-2.5" onClick={close} aria-label="Fechar o tour">✕</button>
      </div>
      <div className="flex flex-col gap-3 p-6">
        <h2 className="text-xl font-extrabold">{s.title}</h2>
        <p className="text-[15px] leading-relaxed text-soft">{s.text}</p>
        {s.href && <Link className="text-sm font-bold" href={s.href} onClick={close}>{s.hrefLabel ?? 'Abrir'}</Link>}
        <div className="flex gap-1.5 pt-1" aria-hidden="true">
          {TOUR_STEPS.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-primary' : 'bg-surface-3'}`} />)}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3">
        <button type="button" className="btn-ghost" onClick={close}>{step === last ? 'Fechar' : 'Pular tour'}</button>
        <div className="flex gap-2">
          {step > 0 && <button type="button" className="btn-secondary" onClick={() => setStep(step - 1)}>Voltar</button>}
          {step < last ? <button type="button" className="btn" onClick={() => setStep(step + 1)}>Próximo</button> : <button type="button" className="btn" onClick={close}>Concluir</button>}
        </div>
      </div>
    </dialog>
  );
}
