/**
 * Datas que as fontes mandam sem fuso ("2026-12-02" ou "2026-12-02T00:00:00") são horário de Brasília. Sem isto, o servidor
 * (UTC na Vercel) lê como meia-noite UTC e a tela mostra 21:00 do dia anterior.
 */
export function parseBrDate(v: string | null | undefined, fallback: Date = new Date()): Date {
  const s = (v ?? '').trim();
  if (!s) return fallback;
  const semFuso = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)?$/.test(s);
  const d = new Date(semFuso ? `${s.length === 10 ? `${s}T00:00:00` : s.replace(' ', 'T')}-03:00` : s);
  return Number.isNaN(d.getTime()) ? fallback : d;
}
