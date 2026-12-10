import { matchStore, storeCode } from '@/lib/stores';

/**
 * Escolha da loja entre as oficiais (Listas oficiais > Loja). Valor gravado = código da unidade (ex.: POA10).
 * Se o processo já tem um texto que não casa com nenhuma loja (veio da planilha, por exemplo), ele continua como opção
 * "fora da lista", para a edição não apagar o dado; o admin decide depois se acerta.
 */
export function StoreSelect({ name, stores, defaultValue }: { name: string; stores: { label: string }[]; defaultValue?: string | null }) {
  const current = (defaultValue ?? '').trim();
  const matched = matchStore(current, stores);
  const selected = matched ?? current;
  const orphan = current && !matched ? current : null;
  return (
    <select className="input" name={name} defaultValue={selected}>
      <option value="">—</option>
      {orphan && <option value={orphan}>{orphan} (fora da lista)</option>}
      {stores.map((s) => <option key={s.label} value={storeCode(s.label) ?? s.label}>{s.label}</option>)}
    </select>
  );
}
