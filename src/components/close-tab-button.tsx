'use client';

import { useRouter } from 'next/navigation';

/** "Fechar esta aba": fecha a aba aberta a partir da lista; se o navegador não deixar (aba aberta direto), volta para a lista. */
export function CloseTabButton() {
  const router = useRouter();
  return (
    <button type="button" className="btn" onClick={() => { window.close(); window.setTimeout(() => router.push('/publicacoes'), 150); }}>
      Fechar esta aba
    </button>
  );
}
