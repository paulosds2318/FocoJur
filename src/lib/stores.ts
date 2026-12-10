/** Lojas oficiais (lista "Loja" em Listas oficiais): rótulo "Porto Alegre (POA10)", valor gravado no processo = código da unidade (POA10). */
type StoreRow = { label: string };

const key = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '');

export const storeCode = (label: string) => /\(([A-Za-z0-9]+)\)\s*$/.exec(label)?.[1]?.toUpperCase() ?? null;
const storeName = (label: string) => label.replace(/\([^)]*\)\s*$/, '').trim();

/**
 * Traduz o texto que veio da planilha, do DJEN ou digitado para o código de uma loja oficial; `null` quando não dá
 * para ter certeza (o texto original é mantido, nunca adivinhado). Regras, nesta ordem:
 * código exato (POA10, "POA 10"); nome da cidade (Porto Alegre); prefixo de 3 letras (POA) só quando é de uma única loja
 * (SAO existe em Guarulhos e Congonhas: fica sem tradução); nome da cidade dentro do texto ("LOJA PORTO ALEGRE").
 */
export function matchStore(text: string | null | undefined, stores: StoreRow[]): string | null {
  const t = key(text ?? '');
  if (!t) return null;
  const list = stores.map((s) => ({ code: storeCode(s.label), name: key(storeName(s.label)) })).filter((s): s is { code: string; name: string } => !!s.code)
    .filter((s, i, all) => all.findIndex((x) => x.code === s.code) === i); // a mesma loja cadastrada duas vezes não torna ambíguo
  const byCode = list.find((s) => key(s.code) === t);
  if (byCode) return byCode.code;
  const byName = list.filter((s) => s.name === t);
  if (byName.length === 1) return byName[0].code;
  if (t.length === 3) {
    const pref = list.filter((s) => key(s.code).slice(0, 3) === t);
    if (pref.length === 1) return pref[0].code;
    return null;
  }
  const inside = list.filter((s) => s.name.length >= 5 && t.includes(s.name));
  return inside.length === 1 ? inside[0].code : null;
}
