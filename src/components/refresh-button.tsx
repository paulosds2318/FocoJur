'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from './toast';

/** Botão de atualizar a tela (mesmo padrão do projeto DMA): só o ícone, recarrega os dados sem perder filtros nem a posição. */
export function RefreshButton({ label = 'Atualizar dados' }: { label?: string }) {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    router.refresh();
    window.setTimeout(() => {
      setRefreshing(false);
      toast.sucesso('Dados atualizados.');
    }, 900);
  }

  return (
    <button type="button" className="btn-secondary !px-3" onClick={refresh} title={label} aria-label={label} disabled={refreshing}>
      <svg className={refreshing ? 'animate-spin' : undefined} width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M20 7v5h-5M4 17v-5h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5.6 9a7 7 0 0 1 11.55-2L20 12M4 12l2.85 5a7 7 0 0 0 11.55-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
