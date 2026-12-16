'use client';

import { useRef, useState } from 'react';
import { ConfirmDialog, type ConfirmText } from './confirm';

/** Botão de envio com confirmação: abre o pop-up e só envia o formulário em que está depois do "Confirmar". */
export function ConfirmButton({ title, message, confirmLabel, className, children, ...rest }:
  ConfirmText & { className?: string; children: React.ReactNode } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'onClick' | 'title'>) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button {...rest} ref={btn} type="button" className={className} onClick={() => setOpen(true)}>{children}</button>
      <ConfirmDialog open={open} text={{ title, message, confirmLabel }} onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          const b = btn.current, f = b?.form;
          if (!b || !f) return;
          if (b.name) { const h = document.createElement('input'); h.type = 'hidden'; h.name = b.name; h.value = b.value; f.appendChild(h); f.requestSubmit(); h.remove(); } else f.requestSubmit();
        }} />
    </>
  );
}
