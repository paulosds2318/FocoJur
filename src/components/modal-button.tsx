'use client';

import { useRef } from 'react';

/** Botão que abre um pop-up (dialog nativo) com o conteúdo: fecha no X, no Esc ou clicando fora. */
export function ModalButton({ label, title, children, className = 'btn-secondary' }: { label: string; title: string; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={`${className} print:hidden`} onClick={() => ref.current?.showModal()} aria-haspopup="dialog">{label}</button>
      <dialog
        ref={ref}
        aria-label={title}
        onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
        className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-card border border-border bg-surface p-0 text-text shadow-[0_12px_40px_rgba(0,0,0,0.3)] backdrop:bg-black/40 print:hidden"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <h2 className="text-base font-extrabold">{title}</h2>
          <button type="button" className="btn-ghost px-2.5" onClick={() => ref.current?.close()} aria-label="Fechar">✕</button>
        </div>
        <div className="flex flex-col gap-3 p-5">{children}</div>
      </dialog>
    </>
  );
}
