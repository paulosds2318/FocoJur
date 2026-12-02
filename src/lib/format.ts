const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function money(v: string | number | null | undefined) {
  if (v === null || v === undefined || v === '') return '—';
  return brl.format(Number(v));
}

/** Aceita 'YYYY-MM-DD' (coluna date) ou Date. */
export function dateBr(v: string | Date | null | undefined) {
  if (!v) return '—';
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v.split('-').reverse().join('/');
  return new Date(v).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

export function dateTimeBr(v: string | Date | null | undefined) {
  if (!v) return '—';
  return new Date(v).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
}

/**
 * Data de publicação como os portais mostram: o DJEN e o Projuris só informam o DIA (sem hora), então mostramos só a data
 * em vez de um "00:00" inventado. Se vier com hora de verdade, mostra a hora.
 */
export function publishedBr(v: string | Date | null | undefined) {
  if (!v) return '—';
  const d = new Date(v);
  const hm = d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false });
  return hm === '00:00' || hm === '24:00' ? d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : dateTimeBr(d);
}

/** Hora do evento processual que a intimação do tribunal cita no texto ("evento processual ocorrido em (27/11/2026 12:28:53)"). */
export function eventAtFrom(text: string | null | undefined): string | null {
  const m = /ocorrido em \((\d{2}\/\d{2}\/\d{4}) (\d{2}:\d{2})(?::\d{2})?\)/i.exec(text ?? '');
  return m ? `${m[1]} ${m[2]}` : null;
}

export const PORTFOLIO_LABEL = { civil: 'Cível', labor: 'Trabalhista', procon: 'Procon' } as const;
export const PROGNOSIS_LABEL = { probable: 'Provável', possible: 'Possível', remote: 'Remoto' } as const;
export const PROGNOSIS_CLS = { probable: 'b-red', possible: 'b-yel', remote: 'b-teal' } as const;

/** Valor do banco ('2450.00') no formato de digitação pt-BR ('2.450,00'), para preencher formulários. */
export function moneyInput(v: string | number | null | undefined) {
  if (v === null || v === undefined || v === '') return '';
  return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
