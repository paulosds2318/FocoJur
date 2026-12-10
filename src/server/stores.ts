import { getLookups } from './lookups';
import { matchStore } from '@/lib/stores';

/** Tradutor de loja para gravação: código oficial quando reconhece; senão o texto original em maiúsculas (nunca perde o dado). */
export async function storeMatcher() {
  const { store } = await getLookups(['store']);
  return (text: string | null | undefined): string | null => {
    const t = (text ?? '').trim();
    if (!t) return null;
    return matchStore(t, store) ?? t.toUpperCase();
  };
}
