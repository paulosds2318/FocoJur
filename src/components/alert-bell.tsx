'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

export type BellItem = { id: string; label: string; text: string; when: string; isNew: boolean; due: string | null };

/**
 * Sininho do topo: o selo vermelho mostra quantas publicações chegaram desde a última vez que a pessoa abriu o sino;
 * sem novidade, mostra em cinza o total que aguarda decisão. A lista vem pelo prazo sugerido mais próximo.
 */
export function AlertBell({ total, newCount, items, onSeen, canDecide }: { total: number; newCount: number; items: BellItem[]; onSeen: () => Promise<void>; canDecide: boolean }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const shownNew = seen ? 0 : newCount;
  // o layout não recarrega entre as telas: quando o servidor traz outra contagem, vale a contagem nova (senão, depois da 1ª abertura, o sino nunca mais mostraria novidade)
  useEffect(() => { setSeen(false); }, [newCount]);
  const toggle = () => {
    if (!open && canDecide) { setSeen(true); void onSeen(); }
    setOpen((v) => !v);
  };
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <div ref={box} className="relative z-40">
      <button
        type="button" onClick={toggle} aria-expanded={open} aria-haspopup="true"
        aria-label={total ? `Publicações: ${total} ${canDecide ? 'aguardando decisão' : 'pendentes na equipe'}${shownNew ? `, ${shownNew} novas` : ''}` : 'Publicações: nenhuma pendente'}
        className="relative inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-text-muted hover:bg-surface-2 hover:text-text"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {shownNew > 0
          ? <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-primary px-1 text-center text-[10px] font-extrabold leading-[18px] text-white">{shownNew > 99 ? '99+' : shownNew}</span>
          : total > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-surface-3 px-1 text-center text-[10px] font-extrabold leading-[18px] text-soft">{total > 99 ? '99+' : total}</span>}
      </button>
      {open && (
        <div role="region" aria-label="Publicações pendentes" className="absolute right-0 mt-2 w-[min(24rem,calc(100vw-2rem))] rounded-card border border-border bg-surface shadow-[0_12px_40px_rgba(0,0,0,0.25)]">
          <div className="flex flex-col gap-0.5 border-b border-border px-4 py-2.5">
            <span className="text-sm font-extrabold">{total === 0 ? 'Nenhuma publicação pendente' : canDecide ? `${total} ${total === 1 ? 'publicação aguarda' : 'publicações aguardam'} sua decisão` : `${total} ${total === 1 ? 'publicação pendente' : 'publicações pendentes'} na equipe`}</span>
            {total > 0 && <span className="text-xs text-text-muted">{newCount > 0 ? `${newCount} ${newCount === 1 ? 'chegou' : 'chegaram'} desde a última vez que você abriu. ` : ''}Ordem: prazo sugerido mais próximo; as ainda sem prazo vêm depois, da mais antiga para a mais recente.</span>}
          </div>
          <ul className="max-h-[22rem] overflow-y-auto">
            {items.map((i) => (
              <li key={i.id} className="border-b border-border last:border-0">
                <Link href={`/publicacoes?item=${i.id}`} onClick={() => setOpen(false)} className="flex flex-col gap-0.5 px-4 py-2.5 no-underline hover:bg-surface-2 hover:no-underline">
                  <span className="flex items-center gap-2 text-sm font-extrabold text-text">{i.label}{i.isNew && <span className="badge b-red !px-2 !py-0 text-[10px]">Nova</span>}</span>
                  <span className="text-[13px] leading-snug text-soft">{i.text}</span>
                  <span className="text-xs text-text-muted">{i.when}{i.due ? ` · prazo sugerido ${i.due}` : ''}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="px-4 py-2.5"><Link href="/publicacoes" onClick={() => setOpen(false)} className="text-sm font-bold">Ver todas as publicações</Link></div>
        </div>
      )}
    </div>
  );
}
